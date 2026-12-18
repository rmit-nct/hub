import { exchangeCode } from '../infrastructure/repository';

/** OAuth callback: turn the code into a session cookie. */
export async function exchangeAuthCode(code: string | null): Promise<boolean> {
  if (!code) return false;
  return exchangeCode(code);
}
