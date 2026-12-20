import { createServerSupabase } from '@/shared/db';
import type { Database } from '@/shared/db/database.types';
import { type ActionResult, toNlError } from '@/shared/errors';

export type BoardRow = Database['public']['Views']['nl_v_leaderboard']['Row'];

export async function adminLeaderboard(): Promise<BoardRow[]> {
  const supabase = await createServerSupabase();
  const { data } = await supabase.rpc('nl_admin_leaderboard');
  return (data ?? []) as BoardRow[];
}

export async function myScores() {
  const supabase = await createServerSupabase();
  const { data } = await supabase.rpc('nl_my_scores');
  return data ?? [];
}

/** R7.board.display: null when the token is wrong or was rotated. */
export async function displayBoard(token: string) {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('nl_display_board', {
    p_token: token,
  });
  if (error) return null;
  return data ?? [];
}

export async function displayToken(): Promise<string | null> {
  const supabase = await createServerSupabase();
  const { data } = await supabase.rpc('nl_admin_display_token');
  return data ?? null;
}

export async function rotateDisplayToken(
  reason: string
): Promise<ActionResult<null>> {
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc('nl_admin_rotate_display_token', {
    p_reason: reason,
  });
  if (error) return { ok: false, error: toNlError(error) };
  return { ok: true, data: null };
}
