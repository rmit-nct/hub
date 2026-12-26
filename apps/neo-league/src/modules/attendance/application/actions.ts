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
        : op === 'no_show'
          ? await repo.adminMarkNoShow(teamId, reason)
          : await repo.adminWithdraw(teamId, reason);
  if (r.ok) revalidatePath('/admin');
  return toFormState(r, 'Done.');
}

/** R3.checkin.scan: record the check-in for the code on the scanner page. */
export async function checkInAction(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const r = await repo.checkIn(field(form, 'code'));
  if (!r.ok) return { status: 'error', message: r.error.message };
  revalidatePath('/checkin');
  return {
    status: 'ok',
    message: r.data?.already
      ? 'Already checked in earlier; nothing changed.'
      : 'Checked in.',
  };
}

/** R3.checkin.undo: admins only, with a reason. */
export async function undoCheckinAction(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const r = await repo.adminUndoCheckin(
    field(form, 'userId'),
    field(form, 'reason')
  );
  if (r.ok) {
    revalidatePath('/admin/hackathon');
    revalidatePath('/checkin');
  }
  return toFormState(r, 'Check-in undone.');
}
