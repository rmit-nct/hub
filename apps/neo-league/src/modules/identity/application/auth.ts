import { confirmDestination } from '../domain';
import {
  exchangeCode,
  scramblePassword,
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
 * go, or null if the link is not valid. Both kinds of link try to drop any
 * password set before (Supabase also confirms an unconfirmed address when its
 * reset link is used); if that keeps failing, the earlier password works
 * until the owner saves the one they choose next.
 */
export async function confirmEmailLink(
  tokenHash: string | null,
  type: string | null
): Promise<string | null> {
  const destination = confirmDestination(type);
  if (!tokenHash || !destination) return null;
  const linkType = type === 'recovery' ? 'recovery' : 'email';
  if (!(await verifyEmailToken(tokenHash, linkType))) return null;
  // If this keeps failing, the owner still goes on: the password they choose
  // on the next page replaces the earlier one as well.
  await dropEarlierPassword();
  return destination;
}

const RETRY_WAIT_MS = [0, 250, 1000];

async function dropEarlierPassword(): Promise<void> {
  for (const wait of RETRY_WAIT_MS) {
    if (wait) await new Promise((done) => setTimeout(done, wait));
    if (!(await scramblePassword())) return;
  }
}
