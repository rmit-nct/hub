'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { type FormState, toFormState } from '@/shared/errors';
import {
  OTHER_UNIVERSITY,
  PROFILE_DB_FIELDS,
  type ProfileInput,
  profileSchema,
  staffRoleFrom,
} from '../domain';
import * as repo from '../infrastructure/repository';

export type FieldErrors = Partial<Record<keyof ProfileInput, string>>;
export interface ProfileFormState {
  ok: boolean;
  message: string | null;
  fieldErrors: FieldErrors;
}

async function origin(): Promise<string> {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:7804';
  const proto =
    h.get('x-forwarded-proto') ??
    (host.startsWith('localhost') || host.startsWith('127.')
      ? 'http'
      : 'https');
  return `${proto}://${host}`;
}

export async function signInWithGoogle(): Promise<void> {
  const url = await repo.googleSignInUrl(`${await origin()}/auth/callback`);
  redirect(url);
}

export async function signOut(): Promise<void> {
  await repo.signOut();
  redirect('/sign-in');
}

export async function saveProfile(
  _prev: ProfileFormState,
  form: FormData
): Promise<ProfileFormState> {
  const input: ProfileInput = {
    fullName: String(form.get('fullName') ?? ''),
    university: String(form.get('university') ?? ''),
    universityOther: String(form.get('universityOther') ?? ''),
    studentId: String(form.get('studentId') ?? ''),
    background: String(
      form.get('background') ?? ''
    ) as ProfileInput['background'],
    isAdult: (form.get('isAdult') === 'on') as true,
    isUndergrad: (form.get('isUndergrad') === 'on') as true,
    consent: form.get('consent') === 'on',
  };
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: FieldErrors = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof ProfileInput;
      fieldErrors[key] ??= issue.message;
    }
    return {
      ok: false,
      message: 'Please fix the highlighted fields.',
      fieldErrors,
    };
  }
  const isOther = parsed.data.university === OTHER_UNIVERSITY;
  const university = isOther
    ? (parsed.data.universityOther ?? '')
    : parsed.data.university;
  const result = await repo.upsertProfile(parsed.data, isOther, university);
  if (!result.ok) {
    const field = result.error.field
      ? PROFILE_DB_FIELDS[result.error.field]
      : undefined;
    return {
      ok: false,
      message: result.error.message,
      fieldErrors: field ? { [field]: result.error.message } : {},
    };
  }
  redirect('/team');
}

export async function inviteStaff(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const role = staffRoleFrom(form.get('role'));
  const r = await repo.inviteStaff(
    String(form.get('email') ?? ''),
    role,
    String(form.get('reason') ?? '')
  );
  return toFormState(
    r,
    'Invite sent. The role is applied when they sign in with that email address (Google, or a confirmed email account).'
  );
}

export async function updateSettings(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const patch: Record<string, unknown> = {};
  const max = form.get('max_teams');
  if (max) patch.max_teams = Number(max);
  const list = form.get('universities');
  if (typeof list === 'string') {
    patch.universities = list
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  const place = form.get('checkin_place');
  if (typeof place === 'string' && place.trim()) {
    patch.checkin_place = place.trim();
  }
  const r = await repo.updateSettings(patch, String(form.get('reason') ?? ''));
  return toFormState(r, 'Settings saved.');
}

/** R3.checkin.one-time-code: the code is shown once, in this reply only. */
export async function issueLoginCodeAction(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const r = await repo.issueLoginCode(
    String(form.get('email') ?? ''),
    String(form.get('reason') ?? '')
  );
  if (!r.ok || !r.data) return toFormState(r, '');
  const code = `${r.data.slice(0, 4)}-${r.data.slice(4)}`;
  return {
    status: 'ok',
    message: `One-time code: ${code}. Read it to the participant now; it is not shown again. It works once, for 30 minutes, on the sign-in page.`,
  };
}
