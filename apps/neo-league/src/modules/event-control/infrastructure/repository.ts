import { createServerSupabase } from '@/shared/db';
import type { Database } from '@/shared/db/database.types';
import { type ActionResult, toNlError } from '@/shared/errors';
import type { CheckpointKey, EventStatus } from '../domain';

export type Checkpoint = Database['public']['Tables']['nl_checkpoints']['Row'];
export type RubricCriterion =
  Database['public']['Tables']['nl_rubric_criteria']['Row'];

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

export async function getEventStatus(): Promise<EventStatus | null> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('nl_event_status');
  if (error || !data) return null;
  return data as unknown as EventStatus;
}

export async function listCheckpoints(): Promise<Checkpoint[]> {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from('nl_checkpoints')
    .select('*')
    .order('key');
  return data ?? [];
}

export async function listRubric(): Promise<RubricCriterion[]> {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from('nl_rubric_criteria')
    .select('*')
    .order('checkpoint_key')
    .order('position');
  return data ?? [];
}

export async function adjustCheckpoint(
  key: CheckpointKey,
  op: 'open_now' | 'close_now' | 'set_times',
  opensAt: string | null,
  closesAt: string | null,
  reason: string
) {
  const supabase = await createServerSupabase();
  return rpc(
    supabase.rpc('nl_admin_adjust_checkpoint', {
      p_key: key,
      p_op: op,
      p_opens_at: opensAt as string,
      p_closes_at: closesAt as string,
      p_reason: reason,
    })
  );
}

export async function closeJudging(key: CheckpointKey, reason: string) {
  const supabase = await createServerSupabase();
  return rpc(
    supabase.rpc('nl_admin_close_judging', { p_key: key, p_reason: reason })
  );
}

export async function reopenJudging(key: CheckpointKey, reason: string) {
  const supabase = await createServerSupabase();
  return rpc(
    supabase.rpc('nl_admin_reopen_judging', { p_key: key, p_reason: reason })
  );
}

export async function updateRubric(
  key: CheckpointKey,
  criteria: { label: string; max_points: number }[],
  reason: string
) {
  const supabase = await createServerSupabase();
  return rpc(
    supabase.rpc('nl_admin_update_rubric', {
      p_key: key,
      p_criteria: criteria,
      p_reason: reason,
    })
  );
}

export async function updateDaySettings(
  patch: Record<string, string>,
  reason: string
) {
  const supabase = await createServerSupabase();
  return rpc(
    supabase.rpc('nl_admin_update_settings', {
      p_patch: patch,
      p_reason: reason,
    })
  );
}

/** R8.control.final-lock */
export async function finalLock() {
  const supabase = await createServerSupabase();
  return rpc(supabase.rpc('nl_admin_final_lock'));
}

export interface Dashboard {
  teams_by_status: Record<string, number>;
  withdrawn_7_days: number;
  checked_in_teams: number;
  checked_in_people: number;
  submissions: Record<string, number>;
  judging: {
    panel_no: number;
    judge: string | null;
    assigned: number;
    scored: number;
  }[];
  alerts: { kind: string; text: string }[];
}

/** R8.admin.dashboard + R8.admin.capacity-alerts */
export async function dashboard(): Promise<Dashboard | null> {
  const supabase = await createServerSupabase();
  const { data } = await supabase.rpc('nl_admin_dashboard');
  return (data as unknown as Dashboard) ?? null;
}
