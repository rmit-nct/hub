-- Security fix: only RPCs that are granted explicitly may be called.
--
-- 20261219000100 meant to make functions private by default with
-- `alter default privileges ... in schema public revoke execute ... from public`,
-- but a per-schema default can only add privileges: PostgreSQL still gave
-- every new function EXECUTE to PUBLIC. So every function created by the
-- later Phase 1 migrations (including internal SECURITY DEFINER helpers such
-- as nl_add_member and nl_close_registration) could be called by anyone,
-- even anonymous visitors, through the REST API.
--
-- 1. Change the global default for functions created by postgres, so new
--    functions are private unless a migration grants them.
-- 2. Revoke EXECUTE on every existing function in public from everyone.
-- 3. Grant back exactly the RPCs the earlier migrations granted.

alter default privileges for role postgres revoke execute on functions from public;

revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function
  public.nl_is_admin(uuid),
  public.nl_is_staff(uuid),
  public.nl_upsert_profile(text, text, boolean, text, public.nl_background, boolean, boolean, boolean),
  public.nl_claim_staff_invites(),
  public.nl_admin_invite_staff(text, public.nl_staff_role, text),
  public.nl_admin_update_profile(uuid, text, text, boolean, text, public.nl_background, text),
  public.nl_admin_update_settings(jsonb, text)
  to authenticated;

grant execute on function
  public.nl_team_id_of(uuid),
  public.nl_create_team(text),
  public.nl_join_team(text),
  public.nl_leave_team(boolean),
  public.nl_remove_member(uuid),
  public.nl_transfer_captain(uuid),
  public.nl_regenerate_invite_code(),
  public.nl_commit_team(boolean),
  public.nl_team_roster(uuid),
  public.nl_admin_add_member(uuid, uuid, text),
  public.nl_admin_remove_member(uuid, uuid, text),
  public.nl_admin_move_member(uuid, uuid, text),
  public.nl_admin_set_captain(uuid, uuid, text),
  public.nl_set_team_openness(boolean, text),
  public.nl_save_finder_card(text, boolean),
  public.nl_finder_list_people(),
  public.nl_finder_list_teams(),
  public.nl_send_team_request(uuid, uuid, text),
  public.nl_respond_team_request(uuid, boolean),
  public.nl_cancel_team_request(uuid),
  public.nl_my_team_requests()
  to authenticated;

grant execute on function public.nl_registration_status() to anon, authenticated;

grant execute on function
  public.nl_withdraw_team(text),
  public.nl_admin_withdraw_team(uuid, text),
  public.nl_admin_reinstate_team(uuid, text),
  public.nl_admin_disqualify_team(uuid, text)
  to authenticated;

grant execute on function
  public.nl_build_match_draft(),
  public.nl_admin_set_match_group(uuid, uuid, text, int),
  public.nl_admin_discard_match_run(uuid, text),
  public.nl_admin_publish_match_run(uuid, text),
  public.nl_match_run_published(uuid),
  public.nl_respond_match_proposal(uuid, boolean, boolean),
  public.nl_my_match_proposal()
  to authenticated;

