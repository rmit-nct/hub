'use server';

import { revalidatePath } from 'next/cache';
import { vnLocalToIso } from '@/modules/event-control';
import { type FormState, toFormState } from '@/shared/errors';
import { timesProblem } from '../domain';
import * as repo from '../infrastructure/repository';

/** R7.board.display: a new secret; the old display link stops working. */
export async function rotateDisplayAction(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const r = await repo.rotateDisplayToken(String(form.get('reason') ?? ''));
  if (r.ok) revalidatePath('/admin/leaderboard');
  return toFormState(
    r,
    'New display link created. The old one no longer works.'
  );
}

/** R7.board.change-times: the Freeze field is only there before the Freeze. */
export async function changeTimesAction(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const freeze = form.get('freezeAt');
  const reveal = vnLocalToIso(String(form.get('revealAt') ?? ''));
  const freezeIso = freeze === null ? undefined : vnLocalToIso(String(freeze));
  if (!reveal || freezeIso === null) {
    return {
      status: 'error',
      message: 'Enter the time as date and hour (Vietnam time).',
    };
  }
  const r = await repo.changeTimes(
    freezeIso
      ? { freeze_at: freezeIso, reveal_at: reveal }
      : { reveal_at: reveal },
    String(form.get('reason') ?? '')
  );
  if (r.ok) revalidatePath('/admin/leaderboard');
  else {
    const problem = timesProblem(r.error);
    if (problem) return { status: 'error', message: problem };
  }
  return toFormState(r, 'Saved. Every screen follows the new times.');
}

/** R7.board.reveal: uncover the next place on every display screen. */
export async function revealNextAction(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const r = await repo.revealNext(Number(form.get('fromStep') ?? -1));
  if (r.ok) revalidatePath('/admin/leaderboard');
  return toFormState(r, 'Next place revealed.');
}
