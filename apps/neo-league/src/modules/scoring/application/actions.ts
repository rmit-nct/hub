'use server';

import { revalidatePath } from 'next/cache';
import { type FormState, toFormState } from '@/shared/errors';
import { overrideProblem } from '../domain';
import * as repo from '../infrastructure/repository';

const field = (form: FormData, name: string) => String(form.get(name) ?? '');

/** R6.score.revoke: revoke or restore Speed Points, with a reason. */
export async function speedAction(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const r = await repo.setSpeedRevoked(
    field(form, 'submissionId'),
    field(form, 'op') === 'revoke',
    field(form, 'reason')
  );
  if (r.ok) {
    revalidatePath('/admin/hackathon');
    revalidatePath('/admin/leaderboard');
  }
  return toFormState(r, 'Saved.');
}

/** R6.score.override: a new value, or an empty one to remove the override. */
export async function overrideAction(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const text = field(form, 'total').trim();
  if (text) {
    const problem = overrideProblem(text, Number(field(form, 'maxScore')));
    if (problem) return { status: 'error', message: problem };
  }
  const r = await repo.overrideScore(
    field(form, 'submissionId'),
    text ? Number(text) : null,
    field(form, 'reason')
  );
  if (r.ok) {
    revalidatePath('/admin/hackathon');
    revalidatePath('/admin/leaderboard');
  }
  return toFormState(r, 'Saved.');
}
