import { isAuthRetryableFetchError } from '@supabase/supabase-js';

/**
 * The sign-in service could not answer (network, 5xx or too many requests),
 * which says nothing about whether the person is signed in.
 */
export function isAuthBusy(error: unknown): boolean {
  if (isAuthRetryableFetchError(error)) return true;
  return (error as { status?: number } | null)?.status === 429;
}
