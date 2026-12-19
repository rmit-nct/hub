import { confirmDestination } from '../domain';
import {
  exchangeCode,
  scramblePassword,
  signOut,
  verifyEmailToken,
} from '../infrastructure/repository';

/** OAuth callback: turn the code into a session cookie. */
export async function exchangeAuthCode(code: string | null): Promise<boolean> {
  if (!code) return false;
  return exchangeCode(code);
}

/**
 * Emailed link (R1.auth.email-sign-up, R1.auth.password-reset), after the
 * person pressed "Continue": verify the one-time token and return where to
 * go, or null if the link is not valid. Confirming an address drops any
 * password set before, so only the inbox owner's chosen password works.
 */
export async function confirmEmailLink(
  tokenHash: string | null,
  type: string | null
): Promise<string | null> {
  const destination = confirmDestination(type);
  if (!tokenHash || !destination) return null;
  const linkType = type === 'recovery' ? 'recovery' : 'email';
  if (!(await verifyEmailToken(tokenHash, linkType))) return null;
  if (linkType === 'email' && (await scramblePassword())) {
    await signOut();
    return null;
  }
  return destination;
}
