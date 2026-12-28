'use server';

import { revalidatePath } from 'next/cache';
import { type FormState, toFormState } from '@/shared/errors';
import { isCheckpointKey, parseRubric, vnLocalToIso } from '../domain';
import * as repo from '../infrastructure/repository';

const field = (form: FormData, name: string) => String(form.get(name) ?? '');

const invalid = (message: string): FormState => ({ status: 'error', message });

function done(result: Parameters<typeof toFormState>[0], message: string) {
  if (result.ok) revalidatePath('/admin/hackathon');
  return toFormState(result, message);
}

/** R8.control.adjust-window: Open now, Close now, or new times, with a reason. */
export async function adjustCheckpoint(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const key = field(form, 'key');
  const op = field(form, 'op');
  if (!isCheckpointKey(key)) return invalid('Unknown checkpoint.');
  if (op !== 'open_now' && op !== 'close_now' && op !== 'set_times') {
    return invalid('Unknown action.');
  }
  const opens = field(form, 'opensAt');
  const closes = field(form, 'closesAt');
  const opensAt = opens ? vnLocalToIso(opens) : null;
  const closesAt = closes ? vnLocalToIso(closes) : null;
  if ((opens && !opensAt) || (closes && !closesAt)) {
    return invalid('Enter the time as date and hour (Vietnam time).');
  }
  const r = await repo.adjustCheckpoint(
    key,
    op,
    opensAt,
    closesAt,
    field(form, 'reason')
  );
  return done(r, 'Saved. The checkpoint follows the new times now.');
}

/** R8.control.close-judging */
export async function judgingAction(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const key = field(form, 'key');
  if (!isCheckpointKey(key)) return invalid('Unknown checkpoint.');
  const reason = field(form, 'reason');
  const r =
    field(form, 'op') === 'reopen'
      ? await repo.reopenJudging(key, reason)
      : await repo.closeJudging(key, reason);
  return done(r, 'Saved.');
}

/** R5.control.rubric-config */
export async function updateRubric(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const key = field(form, 'key');
  if (!isCheckpointKey(key)) return invalid('Unknown checkpoint.');
  const labels = form.getAll('label').map(String);
  const points = form.getAll('points').map(String);
  const parsed = parseRubric(
    labels.map((label, i) => ({ label, points: points[i] ?? '' })),
    Number(field(form, 'maxScore'))
  );
  if (!parsed.ok) return invalid(parsed.message);
  const r = await repo.updateRubric(
    key,
    parsed.criteria,
    field(form, 'reason')
  );
  return done(r, 'Rubric saved. Judges see it from now on.');
}

/** Check-in window and the day personal codes appear (R3.checkin.qr, window). */
export async function updateDaySettings(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const patch: Record<string, string> = {};
  for (const name of [
    'qr_visible_from',
    'checkin_opens_at',
    'checkin_closes_at',
  ]) {
    const iso = vnLocalToIso(field(form, name));
    if (!iso)
      return invalid('Enter every time as date and hour (Vietnam time).');
    patch[name] = iso;
  }
  const r = await repo.updateDaySettings(patch, field(form, 'reason'));
  return done(r, 'Saved.');
}

/** R8.control.final-lock: after this, scores and ranks cannot change. */
export async function finalLockAction(
  _prev: FormState,
  _form: FormData
): Promise<FormState> {
  const r = await repo.finalLock();
  if (r.ok) {
    revalidatePath('/admin/leaderboard');
    revalidatePath('/admin/hackathon');
  }
  return toFormState(r, 'Results locked. You can start the Reveal.');
}
