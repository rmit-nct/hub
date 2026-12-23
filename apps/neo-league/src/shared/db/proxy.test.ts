import { NextRequest } from 'next/server';
import { beforeEach, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const auth = vi.hoisted(() => ({ getClaims: vi.fn() }));
const jar = vi.hoisted(() => ({
  setAll: (_: { name: string; value: string; options: object }[]) => {},
  options: {} as { httpOnly?: boolean },
}));
vi.mock('@supabase/ssr', () => ({
  createServerClient: (
    _url: string,
    _key: string,
    options: { cookies: typeof jar; cookieOptions: typeof jar.options }
  ) => {
    jar.options = options.cookieOptions;
    jar.setAll = options.cookies.setAll;
    return { auth };
  },
}));

const { refreshSession } = await import('./proxy');
const request = () =>
  new NextRequest('http://localhost/team', { headers: { cookie: 'sb=old' } });

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://localhost');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'k');
});

it('hides the session from scripts on the page', async () => {
  auth.getClaims.mockResolvedValue({ data: null, error: null });
  await refreshSession(request());
  expect(jar.options).toMatchObject({ httpOnly: true });
});

it('passes a refreshed session on to the browser', async () => {
  auth.getClaims.mockImplementation(async () => {
    jar.setAll([{ name: 'sb', value: 'new', options: {} }]);
    return { data: { claims: {} }, error: null };
  });
  const response = await refreshSession(request());
  expect(response.cookies.get('sb')?.value).toBe('new');
});

it('keeps the session when the sign-in service refuses too many refreshes', async () => {
  auth.getClaims.mockImplementation(async () => {
    jar.setAll([{ name: 'sb', value: '', options: { maxAge: 0 } }]);
    return { data: null, error: { status: 429 } };
  });
  const req = request();
  const response = await refreshSession(req);
  expect(response.cookies.get('sb')).toBeUndefined();
  expect(req.cookies.get('sb')?.value).toBe('old');
});
