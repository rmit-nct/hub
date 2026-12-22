'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ZodError } from 'zod';
import { now } from '@/shared/clock';
import {
  AUTH_COPY,
  AUTH_REPLY_MS,
  canSetNewPassword,
  clientIp,
  codeSignInMessage,
  newPasswordSchema,
  resetRequestSchema,
  signInOutcome,
  signInSchema,
  signUpOutcome,
  signUpSchema,
} from '../domain';
import * as repo from '../infrastructure/repository';
import { confirmEmailLink } from './auth';

export interface AuthFormState {
  status: 'idle' | 'error' | 'check-inbox' | 'not-confirmed' | 'sent';
  message: string | null;
  fieldErrors: Record<string, string>;
  email: string;
}

const text = (form: FormData, key: string) => String(form.get(key) ?? '');

/** Waits at least AUTH_REPLY_MS, so reply time reveals nothing. */
async function evenly<T>(work: Promise<T>): Promise<T> {
  const [result] = await Promise.all([
    work,
    new Promise((done) => setTimeout(done, AUTH_REPLY_MS)),
  ]);
  return result;
}

function invalid(error: ZodError, email: string): AuthFormState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    fieldErrors[String(issue.path[0])] ??= issue.message;
  }
  return {
    status: 'error',
    message: 'Please fix the highlighted fields.',
    fieldErrors,
    email,
  };
}

function failed(message: string, email: string): AuthFormState {
  return { status: 'error', message, fieldErrors: {}, email };
}

/** R1.auth.email-sign-in */
export async function signInWithEmail(
  _prev: AuthFormState,
  form: FormData
): Promise<AuthFormState> {
  const email = text(form, 'email');
  const parsed = signInSchema.safeParse({
    email,
    password: text(form, 'password'),
  });
  if (!parsed.success) return invalid(parsed.error, email);
  const outcome = signInOutcome(
    await repo.signInWithPassword(parsed.data.email, parsed.data.password)
  );
  if (outcome === 'wrong-credentials') {
    return failed(AUTH_COPY.wrongCredentials, email);
  }
  if (outcome === 'not-confirmed') {
    return {
      status: 'not-confirmed',
      message: AUTH_COPY.notConfirmed,
      fieldErrors: {},
      email: parsed.data.email,
    };
  }
  if (outcome === 'error') return failed(AUTH_COPY.tryAgain, email);
  redirect('/team');
}

/** R1.auth.email-sign-up: the same screen whether or not the address exists. */
export async function signUpWithEmail(
  _prev: AuthFormState,
  form: FormData
): Promise<AuthFormState> {
  const email = text(form, 'email');
  const parsed = signUpSchema.safeParse({ email });
  if (!parsed.success) return invalid(parsed.error, email);
  const outcome = signUpOutcome(
    await evenly(repo.createEmailAccount(parsed.data.email))
  );
  if (outcome === 'error') return failed(AUTH_COPY.tryAgain, email);
  return {
    status: 'check-inbox',
    message: null,
    fieldErrors: {},
    email: parsed.data.email,
  };
}

/**
 * "Resend email" on the check-inbox and not-confirmed screens. The reply never
 * depends on what Supabase did, so it cannot reveal an unconfirmed account.
 */
export async function resendConfirmationEmail(
  prev: AuthFormState,
  form: FormData
): Promise<AuthFormState> {
  const parsed = resetRequestSchema.safeParse({ email: text(form, 'email') });
  if (!parsed.success) return invalid(parsed.error, text(form, 'email'));
  await evenly(repo.resendConfirmation(parsed.data.email));
  return {
    ...prev,
    status: prev.status === 'idle' ? 'check-inbox' : prev.status,
    message: AUTH_COPY.resent,
    email: parsed.data.email,
  };
}

/** Only a session started by an emailed link in the last hour may continue. */
export async function canResetPassword(): Promise<boolean> {
  return canSetNewPassword(
    await repo.sessionAuthMethods(),
    Math.floor(now().getTime() / 1000)
  );
}

/** R1.auth.password-reset: always the same reply. */
export async function requestPasswordReset(
  _prev: AuthFormState,
  form: FormData
): Promise<AuthFormState> {
  const email = text(form, 'email');
  const parsed = resetRequestSchema.safeParse({ email });
  if (!parsed.success) return invalid(parsed.error, email);
  await evenly(repo.sendPasswordReset(parsed.data.email));
  return {
    status: 'sent',
    message: AUTH_COPY.resetSent,
    fieldErrors: {},
    email: parsed.data.email,
  };
}

/**
 * "Continue" on the page an emailed link opens. Only this press uses the
 * one-time link, so a mail scanner that opens links cannot use it up.
 */
export async function continueEmailLink(form: FormData): Promise<never> {
  const destination = await confirmEmailLink(
    text(form, 'token_hash') || null,
    text(form, 'type') || null
  );
  redirect(destination ?? '/sign-in?error=link');
}

/**
 * R1.auth.password-reset, and the first password after sign-up: needs the
 * session started by the emailed link.
 */
export async function setNewPassword(
  _prev: AuthFormState,
  form: FormData
): Promise<AuthFormState> {
  const parsed = newPasswordSchema.safeParse({
    password: text(form, 'password'),
    confirmPassword: text(form, 'confirmPassword'),
  });
  if (!parsed.success) return invalid(parsed.error, '');
  if (!(await canResetPassword())) return failed(AUTH_COPY.linkInvalid, '');
  const code = await repo.updatePassword(parsed.data.password);
  if (code === 'same_password') {
    return {
      status: 'error',
      message: 'Please fix the highlighted fields.',
      fieldErrors: { password: 'Choose a password you have not used here.' },
      email: '',
    };
  }
  if (code) return failed(AUTH_COPY.linkInvalid, '');
  redirect('/team');
}

/**
 * R3.checkin.one-time-code: sign in with a code from an organiser on
 * Hackathon Day. Wrong, used, expired or out-of-day codes get one message;
 * a network with too many wrong codes is told to wait.
 */
export async function signInWithCode(
  _prev: AuthFormState,
  form: FormData
): Promise<AuthFormState> {
  const code = text(form, 'code').trim();
  const h = await headers();
  const outcome = code
    ? await evenly(
        repo.signInWithLoginCode(
          code,
          clientIp((n) => h.get(n))
        )
      )
    : 'invalid';
  if (outcome !== 'ok') return failed(codeSignInMessage(outcome), '');
  redirect('/team');
}
