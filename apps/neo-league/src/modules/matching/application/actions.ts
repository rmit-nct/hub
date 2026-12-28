'use server';

import { revalidatePath } from 'next/cache';
import { type FormState, toFormState } from '@/shared/errors';
import {
  finderCardSchema,
  lookingForSchema,
  requestMessageSchema,
} from '../domain';
import * as repo from '../infrastructure/repository';

const field = (form: FormData, name: string) => String(form.get(name) ?? '');

function done(
  r: Parameters<typeof toFormState>[0],
  message: string,
  path = '/finder'
): FormState {
  if (r.ok) {
    revalidatePath(path);
    revalidatePath('/team');
  }
  return toFormState(r, message);
}

export async function saveCard(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const v = finderCardSchema.safeParse({
    intro: field(form, 'intro'),
    published: form.get('published') === 'on',
  });
  if (!v.success)
    return {
      status: 'error',
      message: v.error.issues[0]?.message ?? 'Invalid card.',
    };
  return done(
    await repo.saveCard(v.data.intro, v.data.published),
    v.data.published
      ? 'Your card is visible in Team Finder.'
      : 'Card saved (hidden).'
  );
}

export async function setOpenness(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const text = lookingForSchema.safeParse(field(form, 'lookingFor'));
  if (!text.success)
    return {
      status: 'error',
      message: text.error.issues[0]?.message ?? 'Invalid text.',
    };
  const open = form.get('open') === 'on';
  return done(
    await repo.setOpenness(open, text.data),
    open
      ? 'Your team is listed in Team Finder.'
      : 'Your team is hidden from Team Finder.'
  );
}

export async function sendRequest(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const msg = requestMessageSchema.safeParse(field(form, 'message'));
  if (!msg.success)
    return {
      status: 'error',
      message: msg.error.issues[0]?.message ?? 'Invalid message.',
    };
  const teamId = field(form, 'teamId') || null;
  const userId = field(form, 'userId') || null;
  return done(
    await repo.sendRequest(teamId, userId, msg.data),
    teamId ? 'Request sent to the captain.' : 'Invite sent.'
  );
}

export async function respondRequest(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const accept = field(form, 'accept') === 'true';
  return done(
    await repo.respondRequest(field(form, 'id'), accept),
    accept ? 'Accepted.' : 'Declined.'
  );
}

export async function cancelRequest(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  return done(await repo.cancelRequest(field(form, 'id')), 'Cancelled.');
}

export async function respondProposal(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const accept = field(form, 'accept') === 'true';
  return done(
    await repo.respondProposal(
      field(form, 'id'),
      accept,
      form.get('commitment') === 'on'
    ),
    accept
      ? 'You accepted. Your team is created after 7 April if 3 or more accept.'
      : 'You declined.',
    '/match'
  );
}

export async function adminMatchingAction(
  _prev: FormState,
  form: FormData
): Promise<FormState> {
  const op = field(form, 'op');
  const runId = field(form, 'runId');
  const reason = field(form, 'reason');
  const r =
    op === 'build'
      ? await repo.buildDraft()
      : op === 'publish'
        ? await repo.publishRun(runId, reason)
        : op === 'discard'
          ? await repo.discardRun(runId, reason)
          : await repo.setGroup(
              runId,
              field(form, 'userId'),
              field(form, 'group') ? Number(field(form, 'group')) : null,
              reason
            );
  return done(r, 'Done.', '/admin');
}
