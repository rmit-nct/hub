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

export async function adminDisqualify(teamId: string, reason: string) {
  const supabase = await createServerSupabase();
  return rpc(
    supabase.rpc('nl_admin_disqualify_team', {
      p_team_id: teamId,
      p_reason: reason,
    })
  );
}
