import 'server-only';

import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { Database } from './database.types';

export type NlSupabase = ReturnType<typeof createServerClient<Database>>;

export function supabaseEnv(): { url: string; anonKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error(
      'NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set (see apps/neo-league/.env.example).'
    );
  }
  return { url, anonKey };
}

/**
 * The session cookie: scripts on the page cannot read it, and on the
 * deployed site it only travels over https (the local site has no https).
 */
export const SESSION_COOKIE = {
  httpOnly: true,
  secure: process.env.VERCEL === '1',
};

/** Supabase client acting as the signed-in visitor (RLS applies). */
export async function createServerSupabase(): Promise<NlSupabase> {
  const { url, anonKey } = supabaseEnv();
  const cookieStore = await cookies();
  return createServerClient<Database>(url, anonKey, {
    cookieOptions: SESSION_COOKIE,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component: the proxy refreshes the session.
        }
      },
    },
  });
}

/**
 * Server-only client with the service role key, for the few calls the
 * browser must never make itself (nl_submit_checkpoint records a submission
 * with validity checks the server ran). Never import it in client code.
 */
export function createServiceSupabase(): NlSupabase {
  const { url } = supabaseEnv();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) {
    throw new Error(
      'SUPABASE_SERVICE_ROLE_KEY must be set on the server (see apps/neo-league/.env.example).'
    );
  }
  return createServerClient<Database>(url, key, {
    cookies: { getAll: () => [], setAll: () => {} },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
