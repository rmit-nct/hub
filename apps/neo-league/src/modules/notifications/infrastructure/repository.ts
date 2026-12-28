import { createServerSupabase } from '@/shared/db';
import { type ActionResult, toNlError } from '@/shared/errors';

export interface FailedEmail {
  id: string;
  to_email: string;
  template: string;
  created_at: string;
  attempts: number;
  error: string | null;
}

/** Failed emails, or null when the viewer is not an admin. */
export async function failedEmails(): Promise<FailedEmail[] | null> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('nl_admin_failed_emails');
  return error ? null : data;
}

export async function retryEmails(): Promise<ActionResult<number>> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('nl_admin_retry_emails');
  if (error) return { ok: false, error: toNlError(error) };
  return { ok: true, data: data ?? 0 };
}
