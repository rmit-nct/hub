-- Four admin improvements for Hackathon Day (approved 2026-12-23):
-- R7.board.change-times, R5.judge.replace, R9.notify.stuck-alert.

-- ------------------------------------------------ R7.board.change-times
create or replace function public.nl_admin_update_settings(p_patch jsonb, p_reason text)
 RETURNS nl_event_settings
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_before public.nl_event_settings;
  v_row public.nl_event_settings;
  v_key text;
begin
  select * into v_before from public.nl_event_settings where id = 1 for update;
  for v_key in select jsonb_object_keys(coalesce(p_patch, '{}'::jsonb)) loop
    if v_key in ('id', 'registration_closed_processed_at', 'updated_at', 'updated_by', 'final_locked_at') then
      perform public.nl_raise('NL_INVALID_FIELD', v_key);
    end if;
  end loop;
  update public.nl_event_settings s
  set (
    registration_opens_at, registration_closes_at, finder_opens_at, finder_closes_at,
    withdraw_deadline_at, reinstate_until_at, match_draft_at, match_accept_until_at,
    max_teams, commitment_text, consent_version, universities,
    checkin_opens_at, checkin_closes_at, qr_visible_from, freeze_at, reveal_at,
    withdraw_reminder_at, checkin_reminder_at, checkin_place, site_url,
    updated_at, updated_by
  ) = (
    select r.registration_opens_at, r.registration_closes_at, r.finder_opens_at, r.finder_closes_at,
      r.withdraw_deadline_at, r.reinstate_until_at, r.match_draft_at, r.match_accept_until_at,
      r.max_teams, r.commitment_text, r.consent_version, r.universities,
      r.checkin_opens_at, r.checkin_closes_at, r.qr_visible_from, r.freeze_at, r.reveal_at,
      r.withdraw_reminder_at, r.checkin_reminder_at, r.checkin_place, r.site_url,
      now(), v_admin
    from jsonb_populate_record(v_before, p_patch) r
  )
  where s.id = 1
  returning * into v_row;
  if v_row.checkin_closes_at <= v_row.checkin_opens_at then
    perform public.nl_raise('NL_INVALID_FIELD', 'checkin_closes_at');
  end if;
  if v_row.freeze_at is distinct from v_before.freeze_at then
    -- Moving a Freeze that has begun would show the live scores.
    if clock_timestamp() >= v_before.freeze_at then
      perform public.nl_raise('NL_FREEZE_STARTED');
    end if;
    if v_before.final_locked_at is not null then
      perform public.nl_raise('NL_FINAL_LOCKED');
    end if;
    if v_row.freeze_at <= clock_timestamp() then
      perform public.nl_raise('NL_INVALID_FIELD', 'freeze_at');
    end if;
    -- Only a rehearsal can have left one before the Freeze.
    delete from public.nl_board_snapshots where kind = 'freeze';
  end if;
  if v_row.reveal_at <= v_row.freeze_at then
    perform public.nl_raise('NL_INVALID_FIELD', 'reveal_at');
  end if;
  if v_row.reveal_at is distinct from v_before.reveal_at then
    -- Waits for a "Start the Reveal" pressed at the same moment.
    perform 1 from public.nl_reveal_state where id = 1 for share;
    if exists (select 1 from public.nl_reveal_state where started_at is not null) then
      perform public.nl_raise('NL_REVEAL_STARTED');
    end if;
    if v_row.reveal_at <= clock_timestamp() then
      perform public.nl_raise('NL_INVALID_FIELD', 'reveal_at');
    end if;
  end if;
  if (v_row.freeze_at, v_row.reveal_at) is distinct from (v_before.freeze_at, v_before.reveal_at) then
    perform public.nl_tick('board');
    perform public.nl_tick('admin');
  end if;
  if v_row.withdraw_reminder_at >= v_row.withdraw_deadline_at then
    perform public.nl_raise('NL_INVALID_FIELD', 'withdraw_reminder_at');
  end if;
  if v_row.checkin_reminder_at >= v_row.checkin_opens_at then
    perform public.nl_raise('NL_INVALID_FIELD', 'checkin_reminder_at');
  end if;
  if v_row.site_url !~ '^https?://[A-Za-z0-9.-]+(:[0-9]+)?$' then
    perform public.nl_raise('NL_INVALID_FIELD', 'site_url');
  end if;
  perform public.nl_audit('settings.update', 'nl_event_settings', '1', to_jsonb(v_before), to_jsonb(v_row), v_reason);
  return v_row;
end;
$$;

create or replace function public.nl_freeze_tick()
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  v_freeze timestamptz := (select freeze_at from public.nl_event_settings where id = 1);
begin
  if now() < v_freeze then
    return false;
  end if;
  if not exists (select 1 from public.nl_board_snapshots where kind = 'freeze') then
    -- An admin may be moving the Freeze right now: wait and read it again.
    select freeze_at into v_freeze from public.nl_event_settings where id = 1 for share;
    if now() < v_freeze then
      return false;
    end if;
    insert into public.nl_board_snapshots (kind, rows)
      values ('freeze', public.nl_board_rows())
      on conflict do nothing;
    perform public.nl_tick('board');
  end if;
  return true;
end;
$$;

-- ------------------------------------------------ R5.judge.replace
-- Replacing a judge keeps the scores, so there is nothing to confirm.
drop function public.nl_admin_set_panel_judge(int, uuid, text, boolean);
create or replace function public.nl_admin_set_panel_judge(p_panel_no integer, p_judge_id uuid, p_reason text)
 RETURNS nl_judge_panels
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_before public.nl_judge_panels;
  v_row public.nl_judge_panels;
begin
  select * into v_before from public.nl_judge_panels where panel_no = p_panel_no for update;
  if v_before.panel_no is null then
    perform public.nl_raise('NL_NOT_FOUND');
  end if;
  if p_judge_id is null then
    perform public.nl_raise('NL_PANEL_SIZE', 'judge');
  end if;
  if not public.nl_is_judge(p_judge_id) then
    perform public.nl_raise('NL_NOT_A_JUDGE', 'judge');
  end if;
  begin
    update public.nl_judge_panels set judge_id = p_judge_id, updated_at = now()
      where panel_no = p_panel_no returning * into v_row;
  exception when unique_violation then
    perform public.nl_raise('NL_JUDGE_IN_PANEL', 'judge');
  end;
  perform public.nl_audit('panel.set_judge', 'nl_judge_panels', p_panel_no::text,
    jsonb_build_object('judge_id', v_before.judge_id),
    jsonb_build_object('judge_id', p_judge_id), v_reason);
  -- Both judges' open lists follow the change.
  perform public.nl_tick('queue');
  return v_row;
end;
$$;

create or replace function public.nl_save_score(p_submission_id uuid, p_points jsonb, p_not_genuine boolean DEFAULT false, p_note text DEFAULT NULL::text)
 RETURNS nl_scores
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  v_uid uuid := public.nl_require_user();
  v_key public.nl_checkpoint_key;
  v_crit public.nl_rubric_criteria;
  v_val text;
  v_total int := 0;
  v_clean jsonb := '{}'::jsonb;
  v_row public.nl_scores;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  -- Lock the assignment and its panel, so an admin's move or judge change
  -- waits for this save (or this save sees the change and is refused).
  perform 1 from public.nl_judge_assignments a
    join public.nl_judge_panels p on p.panel_no = a.panel_no
    where a.submission_id = p_submission_id
    for no key update of a for share of p;
  if public.nl_submission_judge(p_submission_id) is distinct from v_uid then
    perform public.nl_raise('NL_NOT_ASSIGNED');
  end if;
  -- R5.judge.replace: a replaced judge's score can be changed by admins only.
  if exists (select 1 from public.nl_scores sc where sc.submission_id = p_submission_id and sc.judge_id <> v_uid) then
    perform public.nl_raise('NL_SCORED_BY_OTHER');
  end if;
  select s.checkpoint_key into v_key from public.nl_submissions s where s.id = p_submission_id;
  perform 1 from public.nl_checkpoints c where c.key = v_key for share;
  perform public.nl_require_judging_open(v_key);
  for v_crit in select * from public.nl_rubric_criteria r where r.checkpoint_key = v_key order by r.position loop
    v_val := p_points ->> v_crit.id::text;
    if v_val is null or v_val !~ '^[0-9]{1,2}$' or v_val::int > v_crit.max_points then
      perform public.nl_raise('NL_SCORE_INVALID', v_crit.label);
    end if;
    v_total := v_total + v_val::int;
    v_clean := v_clean || jsonb_build_object(v_crit.id::text, v_val::int);
  end loop;
  if coalesce(p_not_genuine, false) and v_note is null then
    perform public.nl_raise('NL_FIELD_REQUIRED', 'note');
  end if;
  insert into public.nl_scores (submission_id, judge_id, points, total, not_genuine, not_genuine_note)
    values (p_submission_id, v_uid, v_clean, v_total, coalesce(p_not_genuine, false),
      case when coalesce(p_not_genuine, false) then v_note end)
    on conflict (submission_id) do update set
      judge_id = excluded.judge_id, points = excluded.points, total = excluded.total,
      not_genuine = excluded.not_genuine, not_genuine_note = excluded.not_genuine_note,
      updated_at = now()
    returning * into v_row;
  return v_row;
end;
$$;

-- Refuses the panel the submission is already on: with "delete score" ticked it
-- would lose the score and move nothing.
create or replace function public.nl_admin_move_submission(p_submission_id uuid, p_panel_no integer, p_reason text, p_delete_score boolean DEFAULT false)
 RETURNS nl_judge_assignments
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_before public.nl_judge_assignments;
  v_row public.nl_judge_assignments;
  v_old public.nl_scores;
begin
  select * into v_before from public.nl_judge_assignments where submission_id = p_submission_id for update;
  if v_before.submission_id is null then
    perform public.nl_raise('NL_NOT_FOUND');
  end if;
  if not exists (select 1 from public.nl_judge_panels where panel_no = p_panel_no) then
    perform public.nl_raise('NL_INVALID_FIELD', 'panel');
  end if;
  if v_before.panel_no = p_panel_no then
    perform public.nl_raise('NL_SAME_PANEL');
  end if;
  select * into v_old from public.nl_scores where submission_id = p_submission_id for update;
  if v_old.submission_id is not null then
    if not coalesce(p_delete_score, false) then
      perform public.nl_raise('NL_SCORES_EXIST');
    end if;
    delete from public.nl_scores where submission_id = p_submission_id;
  end if;
  update public.nl_judge_assignments set panel_no = p_panel_no, assigned_at = now()
    where submission_id = p_submission_id returning * into v_row;
  perform public.nl_audit('assignment.move', 'nl_judge_assignments', p_submission_id::text,
    jsonb_build_object('panel_no', v_before.panel_no, 'deleted_score', to_jsonb(v_old)),
    jsonb_build_object('panel_no', p_panel_no), v_reason);
  return v_row;
end;
$$;

-- New columns need new functions.
drop function public.nl_judge_queue();
create or replace function public.nl_judge_queue()
 RETURNS TABLE(submission_id uuid, checkpoint_key nl_checkpoint_key, checkpoint_title text, team_name text, submitted_at timestamp with time zone, scored boolean, total integer, judging_closed boolean, scored_by_other boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  v_uid uuid := public.nl_require_user();
begin
  if not public.nl_is_judge(v_uid) then
    perform public.nl_raise('NL_NOT_A_JUDGE');
  end if;
  perform public.nl_assign_due();
  return query
    select s.id, s.checkpoint_key, c.title, t.name, v.submitted_at,
      sc.submission_id is not null, case when sc.judge_id = v_uid then sc.total end,
      c.judging_closed_at is not null, coalesce(sc.judge_id <> v_uid, false)
    from public.nl_judge_assignments a
    join public.nl_judge_panels p on p.panel_no = a.panel_no
    join public.nl_submissions s on s.id = a.submission_id
    join public.nl_submission_versions v on v.id = s.current_version_id
    join public.nl_checkpoints c on c.key = s.checkpoint_key
    join public.nl_teams t on t.id = s.team_id
    left join public.nl_scores sc on sc.submission_id = s.id
    where p.judge_id = v_uid and clock_timestamp() >= c.closes_at
    order by s.checkpoint_key, t.name;
end;
$$;

drop function public.nl_judge_submission(uuid);
create or replace function public.nl_judge_submission(p_submission_id uuid)
 RETURNS TABLE(submission_id uuid, checkpoint_key nl_checkpoint_key, checkpoint_title text, team_name text, submitted_at timestamp with time zone, version_id uuid, file_pages integer, has_file boolean, has_flow boolean, demo_url text, url_check jsonb, ai_tools text, description text, points jsonb, total integer, not_genuine boolean, not_genuine_note text, judging_closed boolean, scored_by_other boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  v_uid uuid := public.nl_require_user();
begin
  if public.nl_submission_judge(p_submission_id) is distinct from v_uid then
    perform public.nl_raise('NL_NOT_ASSIGNED');
  end if;
  return query
    select s.id, s.checkpoint_key, c.title, t.name, v.submitted_at, v.id, v.file_pages,
      v.file_path is not null, v.flow_path is not null, v.demo_url, v.url_check, v.ai_tools,
      v.description, sc.points, sc.total, coalesce(sc.not_genuine, false), sc.not_genuine_note,
      c.judging_closed_at is not null,
      exists (select 1 from public.nl_scores o where o.submission_id = s.id and o.judge_id <> v_uid)
    from public.nl_submissions s
    join public.nl_submission_versions v on v.id = s.current_version_id
    join public.nl_checkpoints c on c.key = s.checkpoint_key
    join public.nl_teams t on t.id = s.team_id
    left join public.nl_scores sc on sc.submission_id = s.id and sc.judge_id = v_uid
    where s.id = p_submission_id;
end;
$$;

drop function public.nl_admin_judging_overview();
create or replace function public.nl_admin_judging_overview()
 RETURNS TABLE(submission_id uuid, checkpoint_key nl_checkpoint_key, team_id uuid, team_name text, team_no integer, panel_no integer, judge_email text, judge_total integer, override_total numeric, not_genuine boolean, not_genuine_note text, speed_points integer, speed_place integer, speed_revoked boolean, scored_by text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  v_admin uuid := public.nl_require_admin();
begin
  perform public.nl_assign_due();
  return query
    select s.id, s.checkpoint_key, t.id, t.name, n.team_no, a.panel_no, lower(u.email)::text,
      sc.total, o.total, coalesce(sc.not_genuine, false), sc.not_genuine_note,
      coalesce(sp.points, 0), sp.place, s.speed_revoked_at is not null, lower(su.email)::text
    from public.nl_submissions s
    join public.nl_teams t on t.id = s.team_id
    left join public.nl_team_numbers() n on n.team_id = t.id
    left join public.nl_judge_assignments a on a.submission_id = s.id
    left join public.nl_judge_panels p on p.panel_no = a.panel_no
    left join auth.users u on u.id = p.judge_id
    left join public.nl_scores sc on sc.submission_id = s.id
    left join auth.users su on su.id = sc.judge_id
    left join public.nl_score_overrides o on o.submission_id = s.id
    left join public.nl_v_speed_points sp on sp.submission_id = s.id
    where s.current_version_id is not null
    order by s.checkpoint_key, a.panel_no nulls first, n.team_no;
end;
$$;

revoke all on function
  public.nl_admin_set_panel_judge(int, uuid, text),
  public.nl_judge_queue(),
  public.nl_judge_submission(uuid),
  public.nl_admin_judging_overview()
  from public, anon;
grant execute on function
  public.nl_admin_set_panel_judge(int, uuid, text),
  public.nl_judge_queue(),
  public.nl_judge_submission(uuid),
  public.nl_admin_judging_overview()
  to authenticated;

-- ------------------------------------------------ R9.notify.stuck-alert
-- A retried email waits from the retry, not from when it was first queued.
alter table public.nl_email_outbox add column retried_at timestamptz;

create or replace function public.nl_admin_retry_emails()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  v_admin uuid := public.nl_require_admin();
  v_n int;
begin
  update public.nl_email_outbox set attempts = 0, error = null, failed_at = null, retried_at = now()
    where sent_at is null and failed_at is not null and request_id is null;
  get diagnostics v_n = row_count;
  perform public.nl_audit('email.retry', 'nl_email_outbox', null, null, jsonb_build_object('emails', v_n), null);
  return v_n;
end;
$$;

create or replace function public.nl_admin_dashboard()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  v_admin uuid := public.nl_require_admin();
  v_registered int := (select count(*) from public.nl_teams where status = 'registered');
  v_alerts jsonb := '[]'::jsonb;
  v_r record;
  v_waiting int;
  v_since timestamptz;
begin
  if v_registered >= 40 then
    v_alerts := v_alerts || jsonb_build_object('kind', 'full', 'text', 'Registration is full: 40 teams are registered.');
  elsif v_registered >= 35 then
    v_alerts := v_alerts || jsonb_build_object('kind', 'rooms',
      'text', format('%s teams are registered: update catering and rooms.', v_registered));
  end if;
  for v_r in
    select s.checkpoint_key, a.panel_no, count(*) as n
    from public.nl_judge_assignments a join public.nl_submissions s on s.id = a.submission_id
    where s.current_version_id is not null
    group by 1, 2 having count(*) > 8
    order by 1, 2
  loop
    v_alerts := v_alerts || jsonb_build_object('kind', 'judge_load',
      'text', format('Panel %s has %s %s submissions to score (more than 8).', v_r.panel_no, v_r.n, upper(v_r.checkpoint_key::text)));
  end loop;
  for v_r in
    select s.checkpoint_key, count(*) as n
    from public.nl_submissions s
    join public.nl_checkpoints c on c.key = s.checkpoint_key
    left join public.nl_judge_assignments a on a.submission_id = s.id
    left join public.nl_judge_panels p on p.panel_no = a.panel_no
    where now() >= c.closes_at and s.current_version_id is not null and p.judge_id is null
    group by 1 order by 1
  loop
    v_alerts := v_alerts || jsonb_build_object('kind', 'unassigned',
      'text', format('%s: %s submissions have no judge. Put a judge on every panel.', upper(v_r.checkpoint_key::text), v_r.n));
  end loop;

  -- R9.notify.stuck-alert: only whether the key exists, never its value.
  if not exists (select 1 from vault.decrypted_secrets ds
                 where ds.name = 'resend_api_key' and ds.decrypted_secret <> '') then
    v_alerts := v_alerts || jsonb_build_object('kind', 'email_key',
      'text', 'No email can be sent: the email service key is missing. The project owner adds it in Supabase Vault.');
  end if;
  select count(*), min(coalesce(o.retried_at, o.created_at)) into v_waiting, v_since
    from public.nl_email_outbox o
    where o.sent_at is null and o.failed_at is null and coalesce(o.retried_at, o.created_at) < now() - interval '10 minutes';
  if v_waiting > 0 then
    v_alerts := v_alerts || jsonb_build_object('kind', 'email_stuck',
      'text', format('%s waiting since %s (Vietnam time). Tell the project owner.',
        case when v_waiting = 1 then '1 email has been' else v_waiting || ' emails have been' end,
        to_char(v_since at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI, DD Mon')));
  end if;

  return jsonb_build_object(
    'teams_by_status', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb)
                        from (select status::text, count(*) n from public.nl_teams group by 1) x),
    'withdrawn_7_days', (select count(*) from public.nl_teams where withdrawn_at > now() - interval '7 days'),
    'checked_in_teams', (select count(distinct team_id) from public.nl_checkins where undone_at is null),
    'checked_in_people', (select count(*) from public.nl_checkins where undone_at is null),
    'submissions', (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (
        select c.key::text k, count(s.id) n from public.nl_checkpoints c
        left join public.nl_submissions s on s.checkpoint_key = c.key and s.current_version_id is not null
        group by 1) x),
    'judging', (select coalesce(jsonb_agg(jsonb_build_object(
        'panel_no', p.panel_no, 'judge', lower(u.email),
        'assigned', (select count(*) from public.nl_judge_assignments a where a.panel_no = p.panel_no),
        'scored', (select count(*) from public.nl_judge_assignments a join public.nl_scores sc on sc.submission_id = a.submission_id
                   where a.panel_no = p.panel_no)) order by p.panel_no), '[]'::jsonb)
        from public.nl_judge_panels p left join auth.users u on u.id = p.judge_id),
    'alerts', v_alerts
  );
end;
$$;
