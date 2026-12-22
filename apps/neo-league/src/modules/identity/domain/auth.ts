import { z } from 'zod';

export const AUTH_COPY = {
  invalidEmail: 'Enter a valid email address.',
  wrongCredentials: 'Email or password is incorrect.',
  notConfirmed:
    'Confirm your email first: open the link in the confirmation email we sent you.',
  resetSent:
    'If an account exists, we sent a reset link. It works once and expires after 1 hour.',
  linkInvalid:
    'This link is invalid or has expired. Ask for a new one and use the newest email.',
  tryAgain: 'Something went wrong. Wait a minute and try again.',
  resent:
    'If this address is waiting for confirmation, we sent the email again. Use the newest one.',
  codeInvalid: 'This code does not work. Ask an organiser for a new one.',
  codeRateLimited: 'Too many wrong codes. Wait 5 minutes and try again.',
  passwordRule:
    'At least 8 characters, with at least one letter and one digit.',
} as const;

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email(AUTH_COPY.invalidEmail));

/** The same rule as Supabase Auth (minimum_password_length, letters_digits). */
const password = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .regex(/[A-Za-z]/, 'Add at least one letter.')
  .regex(/\d/, 'Add at least one digit.');

const matching = <T extends { password: string; confirmPassword: string }>(
  v: T
) => v.password === v.confirmPassword;
const mismatch = {
  path: ['confirmPassword'],
  message: 'The passwords do not match.',
};

/**
 * R1.auth.email-sign-up: only the address. The password is chosen after the
 * address is confirmed; "Continue" on the link replaces any earlier one.
 */
export const signUpSchema = z.object({ email });

/** R1.auth.email-sign-in */
export const signInSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.'),
});

/** R1.auth.password-reset, and choosing the first password after sign-up. */
export const resetRequestSchema = z.object({ email });
export const newPasswordSchema = z
  .object({ password, confirmPassword: z.string() })
  .refine(matching, mismatch);

export type SignUpOutcome = 'check-inbox' | 'error';

const SAME_SCREEN = new Set([
  'user_already_exists',
  'email_exists',
  // Throttled sends (this address, or the project's hourly email limit) get
  // the same screen; "Resend email" covers them.
  'over_email_send_rate_limit',
]);

/**
 * Supabase hides existing addresses when confirmations are on; if it ever
 * reports one, show the same screen so the page never reveals it.
 */
export function signUpOutcome(code: string | undefined): SignUpOutcome {
  return !code || SAME_SCREEN.has(code) ? 'check-inbox' : 'error';
}

export type SignInOutcome =
  | 'ok'
  | 'wrong-credentials'
  | 'not-confirmed'
  | 'error';

export function signInOutcome(code: string | undefined): SignInOutcome {
  if (!code) return 'ok';
  if (code === 'invalid_credentials' || code === 'user_not_found') {
    return 'wrong-credentials';
  }
  if (code === 'email_not_confirmed') return 'not-confirmed';
  return 'error';
}

/** Where an emailed link leads once its token is verified. */
export function confirmDestination(
  type: string | null
): '/choose-password' | '/reset-password' | null {
  if (type === 'email' || type === 'signup') return '/choose-password';
  if (type === 'recovery') return '/reset-password';
  return null;
}

/**
 * Sign-up, resend and reset never reply sooner than this. Supabase sends mail
 * before it answers, and only for some addresses, so a fixed minimum keeps
 * the reply time from revealing whether an address is registered.
 */
export const AUTH_REPLY_MS = 2000;

/** How long an emailed link is valid (otp_expiry in Supabase Auth). */
export const EMAIL_LINK_SECONDS = 3600;

export type AuthMethod = { method: string; timestamp: number } | string;

/**
 * R1.auth.password-reset: a new password may be set only by a session that
 * an emailed link started within the last hour, never by a Google or
 * password session.
 */
export function canSetNewPassword(
  amr: readonly AuthMethod[] | undefined,
  nowSeconds: number
): boolean {
  return (amr ?? []).some(
    (m) =>
      typeof m === 'object' &&
      m.method === 'otp' &&
      nowSeconds - m.timestamp <= EMAIL_LINK_SECONDS
  );
}

/**
 * Where a sign-in request came from; wrong one-time codes count per network.
 * Vercel sets these headers itself. An IPv6 address counts by its /64, the
 * block one device or home line usually gets.
 */
export function clientIp(header: (name: string) => string | null): string {
  const forwarded = header('x-forwarded-for')?.split(',')[0]?.trim();
  const ip = (header('x-real-ip')?.trim() || forwarded || '').toLowerCase();
  if (!ip) return 'unknown';
  if (!ip.includes(':')) return ip;
  if (ip.startsWith('::ffff:') && ip.includes('.')) return ip.slice(7);
  const [head = '', tail = ''] = ip.split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const groups = ip.includes('::')
    ? [...left, ...Array(8 - left.length - right.length).fill('0'), ...right]
    : left;
  return `${groups.slice(0, 4).join(':')}::/64`;
}

/** 'retry': the code was accepted but no session started; it was given back. */
export type CodeSignInOutcome = 'ok' | 'invalid' | 'rate_limited' | 'retry';

/** R3.checkin.one-time-code: one message for every bad code. */
export function codeSignInMessage(
  outcome: Exclude<CodeSignInOutcome, 'ok'>
): string {
  if (outcome === 'rate_limited') return AUTH_COPY.codeRateLimited;
  if (outcome === 'retry') return AUTH_COPY.tryAgain;
  return AUTH_COPY.codeInvalid;
}
