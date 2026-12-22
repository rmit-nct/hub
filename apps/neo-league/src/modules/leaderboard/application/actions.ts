'use server';

import { revalidatePath } from 'next/cache';
import { type FormState, toFormState } from '@/shared/errors';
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

/** R7.board.reveal: uncover the next place on every display screen. */
export async function revealNextAction(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const r = await repo.revealNext(Number(form.get('fromStep') ?? -1));
  if (r.ok) revalidatePath('/admin/leaderboard');
  return toFormState(r, 'Next place revealed.');
}
