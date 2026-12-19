import { confirmDestination } from '../domain';
import { exchangeCode, verifyEmailToken } from '../infrastructure/repository';

/** OAuth callback: turn the code into a session cookie. */
export async function exchangeAuthCode(code: string | null): Promise<boolean> {
  if (!code) return false;
  return exchangeCode(code);
}

/**
 * Emailed link (R1.auth.email-sign-up, R1.auth.password-reset): verify the
 * one-time token and return where to go, or null if the link is not valid.
 */
export async function confirmEmailLink(
  tokenHash: string | null,
  type: string | null
): Promise<string | null> {
  const destination = confirmDestination(type);
  if (!tokenHash || !destination) return null;
  const ok = await verifyEmailToken(
    tokenHash,
    type === 'recovery' ? 'recovery' : 'email'
  );
  return ok ? destination : null;
}
