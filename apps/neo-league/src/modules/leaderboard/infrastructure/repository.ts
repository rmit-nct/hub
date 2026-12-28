import { createServerSupabase } from '@/shared/db';
import type { Database } from '@/shared/db/database.types';
import { type ActionResult, toNlError } from '@/shared/errors';
import type { BoardState } from '../domain';

type Fns = Database['public']['Functions'];
export type BoardRow = Fns['nl_admin_leaderboard']['Returns'][number];
export type DisplayRow = Fns['nl_display_board']['Returns'][number];
export type FeedLine = { at: string; line: string };
export type EventStatus = {
  server_now: string;
  day_active: boolean;
  open: { key: string; title: string; closes_at: string } | null;
  next: { key: string; title: string; opens_at: string } | null;
};

export async function adminLeaderboard(): Promise<BoardRow[]> {
  const supabase = await createServerSupabase();
  const { data } = await supabase.rpc('nl_admin_leaderboard');
  return data ?? [];
}

export async function adminExtras(): Promise<
  (BoardState & { feed: FeedLine[] }) | null
> {
  const supabase = await createServerSupabase();
  const { data } = await supabase.rpc('nl_admin_board_extras');
  return (data as unknown as BoardState & { feed: FeedLine[] }) ?? null;
}

export async function myScores() {
  const supabase = await createServerSupabase();
  const { data } = await supabase.rpc('nl_my_scores');
  return data ?? [];
}

export async function publicBoardState(): Promise<{
  scores_hidden: boolean;
  reveal_at: string;
} | null> {
  const supabase = await createServerSupabase();
  const { data } = await supabase.rpc('nl_public_board_state');
  return (
    (data as unknown as { scores_hidden: boolean; reveal_at: string }) ?? null
  );
}

/** R7.board.display: null when the token is wrong or was rotated. */
export async function display(token: string) {
  const supabase = await createServerSupabase();
  const [board, feed, state] = await Promise.all([
    supabase.rpc('nl_display_board', { p_token: token }),
    supabase.rpc('nl_display_feed', { p_token: token }),
    supabase.rpc('nl_display_state', { p_token: token }),
  ]);
  if (board.error || feed.error || state.error) return null;
  return {
    rows: board.data ?? [],
    feed: (feed.data ?? []) as FeedLine[],
    state: state.data as unknown as BoardState & { event: EventStatus },
  };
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

/** R7.board.change-times: only the times given change. */
export async function changeTimes(
  patch: { freeze_at?: string; reveal_at: string },
  reason: string
): Promise<ActionResult<null>> {
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc('nl_admin_update_settings', {
    p_patch: patch,
    p_reason: reason,
  });
  if (error) return { ok: false, error: toNlError(error) };
  return { ok: true, data: null };
}

export async function revealNext(
  fromStep: number
): Promise<ActionResult<null>> {
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc('nl_admin_reveal_next', {
    p_from_step: fromStep,
  });
  if (error) return { ok: false, error: toNlError(error) };
  return { ok: true, data: null };
}
