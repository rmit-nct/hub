import { createServerSupabase, type Tables } from '@/shared/db';
import { type ActionResult, toNlError } from '@/shared/errors';

export type Team = Tables<'nl_teams'>;
export interface RosterEntry {
  user_id: string;
  full_name: string;
  university: string;
  background: 'tech' | 'business' | 'design' | 'other';
  member_role: 'captain' | 'member';
  joined_at: string;
}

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

export async function getMyTeam(
  userId: string
): Promise<{ team: Team; roster: RosterEntry[] } | null> {
  const supabase = await createServerSupabase();
  const { data: membership } = await supabase
    .from('nl_team_members')
    .select('team_id')
    .eq('user_id', userId)
    .maybeSingle();
  if (!membership) return null;
  const { data: team } = await supabase
    .from('nl_teams')
    .select('*')
    .eq('id', membership.team_id)
    .single();
  const { data: roster } = await supabase.rpc('nl_team_roster', {
    p_team_id: membership.team_id,
  });
  if (!team) return null;
  return { team, roster: (roster ?? []) as RosterEntry[] };
}

export async function registrationStatus() {
  const supabase = await createServerSupabase();
  const { data } = await supabase.rpc('nl_registration_status');
  return data?.[0] ?? null;
}

export async function createTeam(name: string) {
  const supabase = await createServerSupabase();
  return rpc(supabase.rpc('nl_create_team', { p_name: name }));
}

export async function joinTeam(code: string) {
  const supabase = await createServerSupabase();
  return rpc(supabase.rpc('nl_join_team', { p_code: code }));
}

export async function leaveTeam(asCaptain: boolean) {
  const supabase = await createServerSupabase();
  return rpc(supabase.rpc('nl_leave_team', { p_as_captain: asCaptain }));
}

export async function removeMember(userId: string) {
  const supabase = await createServerSupabase();
  return rpc(supabase.rpc('nl_remove_member', { p_user_id: userId }));
}

export async function transferCaptain(userId: string) {
  const supabase = await createServerSupabase();
  return rpc(supabase.rpc('nl_transfer_captain', { p_user_id: userId }));
}

export async function regenerateCode() {
  const supabase = await createServerSupabase();
  return rpc(supabase.rpc('nl_regenerate_invite_code'));
}

export async function commitTeam(commitment: boolean) {
  const supabase = await createServerSupabase();
  return rpc(supabase.rpc('nl_commit_team', { p_commitment: commitment }));
}

export interface AdminTeamRow {
  team: Team;
  members: {
    user_id: string;
    full_name: string;
    member_role: 'captain' | 'member';
  }[];
}

export async function adminListTeams(): Promise<AdminTeamRow[]> {
  const supabase = await createServerSupabase();
  const [{ data: teams }, { data: members }, { data: profiles }] =
    await Promise.all([
      supabase.from('nl_teams').select('*').order('created_at'),
      supabase.from('nl_team_members').select('team_id, user_id, member_role'),
      supabase.from('nl_profiles').select('user_id, full_name'),
    ]);
  const names = new Map((profiles ?? []).map((p) => [p.user_id, p.full_name]));
  return (teams ?? []).map((team) => ({
    team,
    members: (members ?? [])
      .filter((m) => m.team_id === team.id)
      .map((m) => ({
        user_id: m.user_id,
        full_name: names.get(m.user_id) ?? '?',
        member_role: m.member_role,
      })),
  }));
}

export async function adminAddMember(
  teamId: string,
  userId: string,
  reason: string
) {
  const supabase = await createServerSupabase();
  return rpc(
    supabase.rpc('nl_admin_add_member', {
      p_team_id: teamId,
      p_user_id: userId,
      p_reason: reason,
    })
  );
}

export async function adminRemoveMember(
  teamId: string,
  userId: string,
  reason: string
) {
  const supabase = await createServerSupabase();
  return rpc(
    supabase.rpc('nl_admin_remove_member', {
      p_team_id: teamId,
      p_user_id: userId,
      p_reason: reason,
    })
  );
}

export async function adminSetCaptain(
  teamId: string,
  userId: string,
  reason: string
) {
  const supabase = await createServerSupabase();
  return rpc(
    supabase.rpc('nl_admin_set_captain', {
      p_team_id: teamId,
      p_user_id: userId,
      p_reason: reason,
    })
  );
}
