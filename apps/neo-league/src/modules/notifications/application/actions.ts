'use server';

import { revalidatePath } from 'next/cache';
import { type FormState, toFormState } from '@/shared/errors';
import * as repo from '../infrastructure/repository';

/** R9.notify.outbox: send the failed emails again on the next run. */
export async function retryEmailsAction(
  _prev: FormState,
  _form: FormData
): Promise<FormState> {
  const r = await repo.retryEmails();
  if (r.ok) revalidatePath('/admin');
  return toFormState(
    r,
    'The failed emails will be sent again within a minute.'
  );
}
