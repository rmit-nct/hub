import { createServerSupabase } from '@/shared/db';
import { type ActionResult, toNlError } from '@/shared/errors';
import type { CheckpointKey } from '../domain';

type DbError = { message: string; details: string } | null;
const fail = (error: NonNullable<DbError>) => ({
  ok: false as const,
  error: toNlError(error),
});

export async function judgeQueue() {
  const supabase = await createServerSupabase();
  const { data } = await supabase.rpc('nl_judge_queue');
  return data ?? [];
}

export async function judgeSubmission(id: string) {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('nl_judge_submission', {
    p_submission_id: id,
  });
  if (error) return null;
  return data?.[0] ?? null;
}

export async function rubric(key: CheckpointKey) {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from('nl_rubric_criteria')
    .select('id, label, max_points')
    .eq('checkpoint_key', key)
    .order('position');
  return data ?? [];
}

/** R5.judge.viewer: a 5-minute link to the judge's file (Storage RLS checks it). */
export async function judgeFileUrl(id: string, which: 'file' | 'flow') {
  const supabase = await createServerSupabase();
  const { data: path } = await supabase.rpc('nl_judge_file_path', {
    p_submission_id: id,
    p_which: which,
  });
  if (!path) return null;
  const { data } = await supabase.storage
    .from('nl-submissions')
    .createSignedUrl(path, 300);
  return data?.signedUrl ?? null;
}

export async function saveScore(
  id: string,
  points: Record<string, number>,
  notGenuine: boolean,
  note: string
): Promise<ActionResult<null>> {
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc('nl_save_score', {
    p_submission_id: id,
    p_points: points,
    p_not_genuine: notGenuine,
    p_note: note,
  });
  if (error) return fail(error);
  return { ok: true, data: null };
}

export async function panels() {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from('nl_judge_panels')
    .select('panel_no, judge_id')
    .order('panel_no');
  return data ?? [];
}

export async function judgingOverview() {
  const supabase = await createServerSupabase();
  const { data } = await supabase.rpc('nl_admin_judging_overview');
  return data ?? [];
}

export async function setPanelJudge(
  panel: number,
  judgeId: string,
  reason: string,
  deleteScores: boolean
): Promise<ActionResult<null>> {
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc('nl_admin_set_panel_judge', {
    p_panel_no: panel,
    p_judge_id: judgeId,
    p_reason: reason,
    p_delete_scores: deleteScores,
  });
  if (error) return fail(error);
  return { ok: true, data: null };
}

export async function moveSubmission(
  id: string,
  panel: number,
  reason: string,
  deleteScore: boolean
): Promise<ActionResult<null>> {
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc('nl_admin_move_submission', {
    p_submission_id: id,
    p_panel_no: panel,
    p_reason: reason,
    p_delete_score: deleteScore,
  });
  if (error) return fail(error);
  return { ok: true, data: null };
}

/** Judges admins can put on panels: staff with the judge role. */
export async function judges() {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from('nl_staff_invites')
    .select('email, claimed_by')
    .eq('role', 'judge')
    .not('claimed_by', 'is', null);
  return (data ?? []).map((j) => ({
    id: j.claimed_by as string,
    email: j.email,
  }));
}
