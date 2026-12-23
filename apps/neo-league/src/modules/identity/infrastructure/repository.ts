import { randomBytes } from 'node:crypto';
import { cache } from 'react';
import {
  createServerSupabase,
  createServiceSupabase,
  isAuthBusy,
  type Tables,
} from '@/shared/db';
import { type ActionResult, toNlError } from '@/shared/errors';
import type { AuthMethod, CodeSignInOutcome, ProfileValues } from '../domain';

export type Profile = Tables<'nl_profiles'>;
export type EventSettings = Tables<'nl_event_settings'>;
export type StaffRole = 'admin' | 'judge' | 'checkin';

export interface Viewer {
  userId: string;
  email: string;
  profile: Profile | null;
  roles: StaffRole[];
}

async function rpcResult<T>(
  call: PromiseLike<{
    data: T | null;
    error: { message: string; details: string } | null;
  }>
): Promise<ActionResult<T | null>> {
  const { data, error } = await call;
  if (error) return { ok: false, error: toNlError(error) };
  return { ok: true, data };
}

/**
 * The signed-in person, read once per page. The token's signature is checked
 * here (getClaims), without asking the Auth server on every page: 200 people
 * at once would use up its database connections. A failing service throws, so
 * nobody is sent to the sign-in page or loses their role because it is busy.
 */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.getClaims();
  if (isAuthBusy(error)) throw error;
  if (!data) return null;
  const { sub: userId, email } = data.claims;
  const [roles, profile] = await Promise.all([
    // Apply pending staff invites for this email (R1.staff.invite-by-email).
    supabase.rpc('nl_claim_staff_invites'),
    supabase
      .from('nl_profiles')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle(),
  ]);
  // A participant can hold a staff invite by mistake: no role, still welcome.
  const refused = roles.error?.message === 'NL_STAFF_CANNOT_PARTICIPATE';
  const failed = (refused ? null : roles.error) ?? profile.error;
  if (failed) throw new Error(`Cannot read the viewer: ${failed.message}`);
  return {
    userId,
    email: email ?? '',
    profile: profile.data,
    roles: (roles.data ?? []) as StaffRole[],
  };
});

export async function getSettings(): Promise<EventSettings> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from('nl_event_settings')
    .select('*')
    .single();
  if (error) throw new Error(`Cannot read event settings: ${error.message}`);
  return data;
}

export async function googleSignInUrl(redirectTo: string): Promise<string> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, queryParams: { prompt: 'select_account' } },
  });
  if (error || !data.url) throw new Error(error?.message ?? 'No sign-in URL');
  return data.url;
}

/** A password nobody knows; letters and digits meet the Auth policy. */
function unknownPassword(): string {
  return `${randomBytes(32).toString('hex')}Nl7`;
}

/**
 * Email accounts (D26). Each returns Supabase's error code, if any.
 * Sign-up sets a password nobody knows; the person chooses theirs after
 * confirming the address (R1.auth.email-sign-up).
 */
export async function createEmailAccount(
  email: string
): Promise<string | undefined> {
  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.signUp({
    email,
    password: unknownPassword(),
  });
  return error ? (error.code ?? 'unknown') : undefined;
}

/**
 * R1.auth.sign-in-limit. When the counter itself fails, people can still
 * sign in: Supabase's own limit is behind it.
 */
async function signInAllowed(email: string): Promise<boolean> {
  try {
    const { data, error } = await createServiceSupabase().rpc(
      'nl_sign_in_try',
      { p_email: email }
    );
    if (error) throw error;
    return data !== false;
  } catch (e) {
    console.error('sign-in tries not counted', e);
    return true;
  }
}

async function settleSignIn(email: string, signedIn: boolean): Promise<void> {
  try {
    const { error } = await createServiceSupabase().rpc('nl_sign_in_settle', {
      p_email: email,
      p_signed_in: signedIn,
    });
    if (error) throw error;
  } catch (e) {
    console.error('sign-in tries not settled', e);
  }
}

export async function signInWithPassword(
  email: string,
  password: string
): Promise<string | undefined> {
  if (!(await signInAllowed(email))) return 'nl_too_many_tries';
  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  const code = error ? (error.code ?? 'unknown') : undefined;
  if (code !== 'invalid_credentials') await settleSignIn(email, !code);
  return code;
}

export async function resendConfirmation(
  email: string
): Promise<string | undefined> {
  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.resend({ type: 'signup', email });
  return error ? (error.code ?? 'unknown') : undefined;
}

export async function sendPasswordReset(
  email: string
): Promise<string | undefined> {
  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.resetPasswordForEmail(email);
  return error ? (error.code ?? 'unknown') : undefined;
}

/** Verifies the token hash from an emailed link and starts a session. */
export async function verifyEmailToken(
  tokenHash: string,
  type: 'email' | 'recovery'
): Promise<boolean> {
  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type,
  });
  return !error;
}

/** The session's sign-in methods (JWT amr claim), verified by Supabase. */
export async function sessionAuthMethods(): Promise<AuthMethod[] | undefined> {
  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getClaims();
  return data?.claims.amr as AuthMethod[] | undefined;
}

export async function updatePassword(
  password: string
): Promise<string | undefined> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.updateUser({ password });
  if (!error && data.user.email) await settleSignIn(data.user.email, true);
  return error ? (error.code ?? 'unknown') : undefined;
}

/** Replaces any password set before the address was confirmed. */
export async function scramblePassword(): Promise<string | undefined> {
  return updatePassword(unknownPassword());
}

export async function exchangeCode(code: string): Promise<boolean> {
  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  return !error;
}

export async function signOut(): Promise<void> {
  const supabase = await createServerSupabase();
  await supabase.auth.signOut();
}

export async function upsertProfile(
  v: ProfileValues,
  universityIsOther: boolean,
  university: string
) {
  const supabase = await createServerSupabase();
  return rpcResult(
    supabase.rpc('nl_upsert_profile', {
      p_full_name: v.fullName,
      p_university: university,
      p_university_is_other: universityIsOther,
      p_student_id: v.studentId,
      p_background: v.background,
      p_is_adult: v.isAdult,
      p_is_undergrad: v.isUndergrad,
      p_consent: v.consent,
    })
  );
}

export async function inviteStaff(
  email: string,
  role: StaffRole,
  reason: string
) {
  const supabase = await createServerSupabase();
  return rpcResult(
    supabase.rpc('nl_admin_invite_staff', {
      p_email: email,
      p_role: role,
      p_reason: reason,
    })
  );
}

export async function listStaffInvites() {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from('nl_staff_invites')
    .select('*')
    .order('created_at', { ascending: false });
  return data ?? [];
}

export async function listProfiles() {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from('nl_profiles')
    .select('*')
    .order('created_at');
  return data ?? [];
}

export async function updateSettings(
  patch: Partial<EventSettings>,
  reason: string
) {
  const supabase = await createServerSupabase();
  return rpcResult(
    supabase.rpc('nl_admin_update_settings', {
      p_patch: patch,
      p_reason: reason,
    })
  );
}

export async function listAuditLog(limit = 50) {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from('nl_audit_log')
    .select('*')
    .order('id', { ascending: false })
    .limit(limit);
  return data ?? [];
}

/** R3.checkin.one-time-code: an admin issues a code for one participant. */
export async function issueLoginCode(
  email: string,
  reason: string
): Promise<ActionResult<string | null>> {
  const supabase = await createServerSupabase();
  return rpcResult(
    supabase.rpc('nl_admin_issue_login_code', {
      p_email: email,
      p_reason: reason,
    })
  );
}

/**
 * Uses a one-time code and starts a session for its owner: the database
 * marks the code used and returns the account's email; the service role
 * makes a sign-in link for it, verified at once (it is never emailed).
 */
export async function signInWithLoginCode(
  code: string
): Promise<CodeSignInOutcome> {
  const service = createServiceSupabase();
  const { data: email, error } = await service.rpc('nl_redeem_login_code', {
    p_code: code,
  });
  if (error || !email) return 'invalid';
  if (await startSession(service, email).catch(() => false)) return 'ok';
  // The code was accepted but no session started: give it back for a retry.
  const { error: releaseError } = await service.rpc('nl_release_login_code', {
    p_code: code,
  });
  if (releaseError) console.error('one-time code not given back', releaseError);
  return 'retry';
}

async function startSession(
  service: ReturnType<typeof createServiceSupabase>,
  email: string
): Promise<boolean> {
  const { data: link, error: linkError } =
    await service.auth.admin.generateLink({ type: 'magiclink', email });
  if (linkError || !link.properties?.hashed_token) return false;
  const supabase = await createServerSupabase();
  const { error: verifyError } = await supabase.auth.verifyOtp({
    token_hash: link.properties.hashed_token,
    type: 'magiclink',
  });
  return !verifyError;
}
