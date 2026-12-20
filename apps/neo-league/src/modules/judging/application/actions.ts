'use server';

import { revalidatePath } from 'next/cache';
import { type FormState, toFormState } from '@/shared/errors';
import * as repo from '../infrastructure/repository';

const field = (form: FormData, name: string) => String(form.get(name) ?? '');

/** R5.judge.score / R5.judge.flag */
export async function saveScoreAction(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const id = field(form, 'submissionId');
  const points: Record<string, number> = {};
  for (const [name, value] of form.entries()) {
    if (name.startsWith('pt:')) points[name.slice(3)] = Number(value);
  }
  const r = await repo.saveScore(
    id,
    points,
    form.get('notGenuine') === 'on',
    field(form, 'note')
  );
  if (r.ok) {
    revalidatePath('/judge');
    revalidatePath(`/judge/${id}`);
  }
  return toFormState(r, 'Score saved. You can change it until judging closes.');
}

/** R5.judge.panels / R5.judge.reassign */
export async function setPanelJudgeAction(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const r = await repo.setPanelJudge(
    Number(field(form, 'panel')),
    field(form, 'judgeId'),
    field(form, 'reason'),
    form.get('deleteScores') === 'on'
  );
  if (r.ok) revalidatePath('/admin/hackathon');
  return toFormState(r, 'Panel saved.');
}

/** R5.judge.reassign */
export async function moveSubmissionAction(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const r = await repo.moveSubmission(
    field(form, 'submissionId'),
    Number(field(form, 'panel')),
    field(form, 'reason'),
    form.get('deleteScore') === 'on'
  );
  if (r.ok) revalidatePath('/admin/hackathon');
  return toFormState(r, 'Moved.');
}
