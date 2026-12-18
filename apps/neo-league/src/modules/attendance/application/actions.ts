'use server';

import { revalidatePath } from 'next/cache';
import { type FormState, toFormState } from '@/shared/errors';
import * as repo from '../infrastructure/repository';

const field = (form: FormData, name: string) => String(form.get(name) ?? '');

export async function withdrawTeam(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const r = await repo.withdrawTeam(field(form, 'reason'));
  if (r.ok) revalidatePath('/team');
  return toFormState(r, 'Your team has been withdrawn.');
}

export async function adminTeamAction(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const teamId = field(form, 'teamId');
  const reason = field(form, 'reason');
  const op = field(form, 'op');
  const r =
    op === 'reinstate'
      ? await repo.adminReinstate(teamId, reason)
      : op === 'disqualify'
        ? await repo.adminDisqualify(teamId, reason)
        : await repo.adminWithdraw(teamId, reason);
  if (r.ok) revalidatePath('/admin');
  return toFormState(r, 'Done.');
}
