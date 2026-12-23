import { createServerSupabase } from '@/shared/db';
import { type ActionResult, toNlError } from '@/shared/errors';
import { leftInPool, stillGrouped } from '../domain';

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

export async function getFinderData(userId: string) {
  const supabase = await createServerSupabase();
  const [card, people, teams, requests] = await Promise.all([
    supabase
      .from('nl_finder_cards')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle(),
    supabase.rpc('nl_finder_list_people'),
    supabase.rpc('nl_finder_list_teams'),
    supabase.rpc('nl_my_team_requests'),
  ]);
  const closed =
    people.error?.message === 'NL_FINDER_CLOSED' ||
    teams.error?.message === 'NL_FINDER_CLOSED';
  return {
    closed,
    card: card.data ?? null,
    people: people.data ?? [],
    teams: teams.data ?? [],
    requests: requests.data ?? [],
  };
}

export async function saveCard(intro: string, published: boolean) {
  const supabase = await createServerSupabase();
  return rpc(
    supabase.rpc('nl_save_finder_card', {
      p_intro: intro,
      p_published: published,
    })
  );
}

export async function setOpenness(open: boolean, lookingFor: string) {
  const supabase = await createServerSupabase();
  return rpc(
    supabase.rpc('nl_set_team_openness', {
      p_open: open,
      p_looking_for: lookingFor,
    })
  );
}

export async function sendRequest(
  teamId: string | null,
  userId: string | null,
  message: string
) {
  const supabase = await createServerSupabase();
  return rpc(
    supabase.rpc('nl_send_team_request', {
      p_team_id: teamId ?? undefined,
      p_user_id: userId ?? undefined,
      p_message: message,
    })
  );
}

export async function respondRequest(id: string, accept: boolean) {
  const supabase = await createServerSupabase();
  return rpc(
    supabase.rpc('nl_respond_team_request', {
      p_request_id: id,
      p_accept: accept,
    })
  );
}

export async function cancelRequest(id: string) {
  const supabase = await createServerSupabase();
  return rpc(supabase.rpc('nl_cancel_team_request', { p_request_id: id }));
}

export async function myProposal() {
  const supabase = await createServerSupabase();
  const { data } = await supabase.rpc('nl_my_match_proposal');
  return data?.[0] ?? null;
}

export async function respondProposal(
  id: string,
  accept: boolean,
  commitment: boolean
) {
  const supabase = await createServerSupabase();
  return rpc(
    supabase.rpc('nl_respond_match_proposal', {
      p_proposal_id: id,
      p_accept: accept,
      p_commitment: commitment,
    })
  );
}

export async function adminMatching() {
  const supabase = await createServerSupabase();
  const { data: runs } = await supabase
    .from('nl_match_runs')
    .select('*')
    .neq('status', 'discarded')
    .order('created_at', { ascending: false })
    .limit(1);
  const run = runs?.[0] ?? null;
  if (!run) return { run: null, proposals: [] };
  const [
    { data: proposals },
    { data: profiles },
    { data: members },
    { data: staff },
  ] = await Promise.all([
    supabase
      .from('nl_match_proposals')
      .select('*')
      .eq('run_id', run.id)
      .order('group_no'),
    supabase
      .from('nl_profiles')
      .select('user_id, full_name, university, background'),
    supabase.from('nl_team_members').select('user_id'),
    supabase.from('nl_staff').select('user_id'),
  ]);
  const byId = new Map((profiles ?? []).map((p) => [p.user_id, p]));
  return {
    run,
    proposals: (proposals ?? []).map((x) => ({
      ...x,
      profile: byId.get(x.user_id) ?? null,
    })),
    leftover: leftInPool(
      profiles ?? [],
      stillGrouped(proposals ?? [], run.finalized_at !== null),
      [...(members ?? []), ...(staff ?? [])].map((x) => x.user_id)
    ),
  };
}

export async function buildDraft() {
  const supabase = await createServerSupabase();
  return rpc(supabase.rpc('nl_build_match_draft'));
}

export async function setGroup(
  runId: string,
  userId: string,
  group: number | null,
  reason: string
) {
  const supabase = await createServerSupabase();
  return rpc(
    supabase.rpc('nl_admin_set_match_group', {
      p_run_id: runId,
      p_user_id: userId,
      p_group_no: group ?? undefined,
      p_reason: reason,
    })
  );
}

export async function publishRun(runId: string, reason: string) {
  const supabase = await createServerSupabase();
  return rpc(
    supabase.rpc('nl_admin_publish_match_run', {
      p_run_id: runId,
      p_reason: reason,
    })
  );
}

export async function discardRun(runId: string, reason: string) {
  const supabase = await createServerSupabase();
  return rpc(
    supabase.rpc('nl_admin_discard_match_run', {
      p_run_id: runId,
      p_reason: reason,
    })
  );
}
