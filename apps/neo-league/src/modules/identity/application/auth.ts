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
 * go, or null if the link is not valid. Both kinds of link drop any password
 * set before (Supabase also confirms an unconfirmed address when its reset
 * link is used), so only the password the inbox owner chooses next works.
 */
export async function confirmEmailLink(
  tokenHash: string | null,
  type: string | null
): Promise<string | null> {
  const destination = confirmDestination(type);
  if (!tokenHash || !destination) return null;
  const linkType = type === 'recovery' ? 'recovery' : 'email';
  if (!(await verifyEmailToken(tokenHash, linkType))) return null;
  if (!(await dropEarlierPassword())) {
    await signOut();
    return null;
  }
  return destination;
}

const SCRAMBLE_ATTEMPTS = 3;

async function dropEarlierPassword(): Promise<boolean> {
  for (let attempt = 0; attempt < SCRAMBLE_ATTEMPTS; attempt++) {
    if (!(await scramblePassword())) return true;
  }
  return false;
}
