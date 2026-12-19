'use server';

import { revalidatePath } from 'next/cache';
import { type FormState, toFormState } from '@/shared/errors';
import { inviteCodeSchema, teamNameSchema } from '../domain';
import * as repo from '../infrastructure/repository';

const field = (form: FormData, name: string) => String(form.get(name) ?? '');

function done(
  result: Parameters<typeof toFormState>[0],
  message: string
): FormState {
  if (result.ok) revalidatePath('/team');
  return toFormState(result, message);
}

export async function createTeam(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const name = teamNameSchema.safeParse(field(form, 'name'));
  if (!name.success)
    return {
      status: 'error',
      message: name.error.issues[0]?.message ?? 'Invalid name.',
    };
  return done(
    await repo.createTeam(name.data),
    'Team created. Share your invite code.'
  );
}

export async function joinTeam(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const code = inviteCodeSchema.safeParse(field(form, 'code'));
  if (!code.success)
    return {
      status: 'error',
      message: code.error.issues[0]?.message ?? 'Invalid code.',
    };
  return done(await repo.joinTeam(code.data), 'You joined the team.');
}

export async function leaveTeam(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  return done(
    await repo.leaveTeam(field(form, 'asCaptain') === 'true'),
    'You left the team.'
  );
}

export async function removeMember(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  return done(
    await repo.removeMember(field(form, 'userId')),
    'Member removed.'
  );
}

export async function transferCaptain(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  return done(
    await repo.transferCaptain(field(form, 'userId')),
    'Captaincy handed over.'
  );
}

export async function regenerateCode(
  _prev: FormState,
  _form: FormData
): Promise<FormState> {
  return done(
    await repo.regenerateCode(),
    'New code issued. The old code no longer works.'
  );
}

export async function commitTeam(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  return done(
    await repo.commitTeam(form.get('commitment') === 'on'),
    'Your team is registered.'
  );
}

function adminDone(
  result: Parameters<typeof toFormState>[0],
  message: string
): FormState {
  if (result.ok) revalidatePath('/admin');
  return toFormState(result, message);
}

export async function adminAddMember(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  return adminDone(
    await repo.adminAddMember(
      field(form, 'teamId'),
      field(form, 'userId'),
      field(form, 'reason')
    ),
    'Member added.'
  );
}

export async function adminRemoveMember(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  return adminDone(
    await repo.adminRemoveMember(
      field(form, 'teamId'),
      field(form, 'userId'),
      field(form, 'reason')
    ),
    'Member removed.'
  );
}

export async function adminSetCaptain(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  return adminDone(
    await repo.adminSetCaptain(
      field(form, 'teamId'),
      field(form, 'userId'),
      field(form, 'reason')
    ),
    'Captain changed.'
  );
}
