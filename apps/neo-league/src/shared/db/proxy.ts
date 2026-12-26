import { type CookieMethodsServer, createServerClient } from '@supabase/ssr';
import { type NextRequest, NextResponse } from 'next/server';
import { isAuthBusy } from './busy';
import type { Database } from './database.types';
import { SESSION_COOKIE, supabaseEnv } from './server';

/** Refreshes the auth cookie on every request (see src/proxy.ts). */
export async function refreshSession(
  request: NextRequest
): Promise<NextResponse> {
  const { url, anonKey } = supabaseEnv();
  type Changes = Parameters<NonNullable<CookieMethodsServer['setAll']>>[0];
  const changes: Changes = [];
  const supabase = createServerClient<Database>(url, anonKey, {
    cookieOptions: SESSION_COOKIE,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        changes.push(...cookiesToSet);
      },
    },
  });
  // Refreshes an expired session; otherwise no request leaves the server.
  const { error } = await supabase.auth.getClaims();
  // The library drops the session when a refresh is refused for being one too
  // many (429); keep it, so the next page can try again.
  if (isAuthBusy(error)) return NextResponse.next({ request });
  for (const { name, value } of changes) request.cookies.set(name, value);
  const response = NextResponse.next({ request });
  for (const { name, value, options } of changes) {
    response.cookies.set(name, value, options);
  }
  return response;
}
