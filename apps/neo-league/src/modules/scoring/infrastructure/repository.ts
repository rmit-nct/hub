import { createServerSupabase } from '@/shared/db';
import { type ActionResult, toNlError } from '@/shared/errors';

export async function setSpeedRevoked(
  submissionId: string,
  revoked: boolean,
  reason: string
): Promise<ActionResult<null>> {
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc('nl_admin_set_speed_revoked', {
    p_submission_id: submissionId,
    p_revoked: revoked,
    p_reason: reason,
  });
  if (error) return { ok: false, error: toNlError(error) };
  return { ok: true, data: null };
}

export async function overrideScore(
  submissionId: string,
  total: number | null,
  reason: string
): Promise<ActionResult<null>> {
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc('nl_admin_override_score', {
    p_submission_id: submissionId,
    p_total: total as number,
    p_reason: reason,
  });
  if (error) return { ok: false, error: toNlError(error) };
  return { ok: true, data: null };
}
