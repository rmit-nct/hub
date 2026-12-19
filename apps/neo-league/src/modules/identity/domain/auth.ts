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

/** R1.auth.email-sign-up */
export const signUpSchema = z
  .object({ email, password, confirmPassword: z.string() })
  .refine(matching, mismatch);

/** R1.auth.email-sign-in */
export const signInSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.'),
});

/** R1.auth.password-reset */
export const resetRequestSchema = z.object({ email });
export const newPasswordSchema = z
  .object({ password, confirmPassword: z.string() })
  .refine(matching, mismatch);

export type SignUpOutcome = 'check-inbox' | 'error';

const SAME_SCREEN = new Set([
  'user_already_exists',
  'email_exists',
  // Only an address that was just sent an email is throttled.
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
): '/profile' | '/reset-password' | null {
  if (type === 'email' || type === 'signup') return '/profile';
  if (type === 'recovery') return '/reset-password';
  return null;
}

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
