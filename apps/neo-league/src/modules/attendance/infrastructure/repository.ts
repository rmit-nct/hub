import { createServerSupabase } from '@/shared/db';
import { type ActionResult, toNlError } from '@/shared/errors';

async function rpc<T>(
  call: PromiseLike<{
    data: T | null;
    error: { message: string; details: string } | null;
  }>
): Promise<ActionResult<T | null>> {
  const { data, error } = await call;
  if (error) return { ok: false, error: toNlError(error) };
  return { ok: true, data };
}

export async function withdrawTeam(reason: string) {
  const supabase = await createServerSupabase();
  return rpc(supabase.rpc('nl_withdraw_team', { p_reason: reason }));
}

export async function adminWithdraw(teamId: string, reason: string) {
  const supabase = await createServerSupabase();
  return rpc(
    supabase.rpc('nl_admin_withdraw_team', {
      p_team_id: teamId,
      p_reason: reason,
    })
  );
}

export async function adminReinstate(teamId: string, reason: string) {
  const supabase = await createServerSupabase();
  return rpc(
    supabase.rpc('nl_admin_reinstate_team', {
      p_team_id: teamId,
      p_reason: reason,
    })
  );
}

export async function adminMarkNoShow(teamId: string, reason: string) {
  const supabase = await createServerSupabase();
  return rpc(
    supabase.rpc('nl_admin_mark_no_show', {
      p_team_id: teamId,
      p_reason: reason,
    })
  );
}

export async function adminDisqualify(teamId: string, reason: string) {
  const supabase = await createServerSupabase();
  return rpc(
    supabase.rpc('nl_admin_disqualify_team', {
      p_team_id: teamId,
      p_reason: reason,
    })
  );
}

export async function myCheckinCode(): Promise<string | null> {
  const supabase = await createServerSupabase();
  const { data } = await supabase.rpc('nl_my_checkin_code');
  return data ?? null;
}

export interface CheckinLookup {
  user_id: string;
  full_name: string;
  university: string;
  student_id: string;
  team_id: string | null;
  team_name: string | null;
  team_status: string | null;
  checked_in_at: string | null;
  checked_in_by_email: string | null;
}

export async function lookupCheckin(code: string) {
  const supabase = await createServerSupabase();
  const r = await rpc(supabase.rpc('nl_checkin_lookup', { p_code: code }));
  if (!r.ok) return r;
  const row = (r.data ?? [])[0] as CheckinLookup | undefined;
  return { ok: true as const, data: row ?? null };
}

export async function checkIn(code: string) {
  const supabase = await createServerSupabase();
  const r = await rpc(supabase.rpc('nl_check_in', { p_code: code }));
  if (!r.ok) return r;
  return { ok: true as const, data: (r.data ?? [])[0] ?? null };
}

export async function checkinCounts() {
  const supabase = await createServerSupabase();
  const { data } = await supabase.rpc('nl_checkin_counts');
  return data?.[0] ?? null;
}

/** R3.checkin.team-status: active check-ins of the caller's team (RLS). */
export async function teamCheckins(teamId: string) {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from('nl_checkins')
    .select('user_id, checked_in_at')
    .eq('team_id', teamId)
    .is('undone_at', null);
  return data ?? [];
}

/** Admin: latest active check-ins with the person and team, for undo. */
export async function adminRecentCheckins() {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from('nl_checkins')
    .select(
      'id, user_id, checked_in_at, nl_profiles(full_name, student_id), nl_teams(name)'
    )
    .is('undone_at', null)
    .order('checked_in_at', { ascending: false })
    .limit(100);
  return data ?? [];
}

export async function adminUndoCheckin(userId: string, reason: string) {
  const supabase = await createServerSupabase();
  return rpc(
    supabase.rpc('nl_admin_undo_checkin', {
      p_user_id: userId,
      p_reason: reason,
    })
  );
}
