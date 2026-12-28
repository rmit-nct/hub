import { beforeEach, describe, expect, it, vi } from 'vitest';

const session = vi.hoisted(() => ({
  auth: { getClaims: vi.fn() },
  rpc: vi.fn(),
  from: vi.fn(),
}));
vi.mock('@/shared/db', async (original) => ({
  ...(await original<object>()),
  createServerSupabase: async () => session,
}));
vi.mock('server-only', () => ({}));

const { getViewer } = await import('../infrastructure/repository');

const claims = {
  data: { claims: { sub: 'u1', email: 'lan@example.com' } },
  error: null,
};
const profileIs = (result: object) =>
  session.from.mockReturnValue({
    select: () => ({
      eq: () => ({ maybeSingle: async () => result }),
    }),
  });

describe('[R1.auth.sign-in-options] who is signed in, on a busy day', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    session.auth.getClaims.mockResolvedValue(claims);
    session.rpc.mockResolvedValue({ data: ['admin'], error: null });
    profileIs({ data: null, error: null });
  });

  it('reads the person from the verified token', async () => {
    expect(await getViewer()).toEqual({
      userId: 'u1',
      email: 'lan@example.com',
      profile: null,
      roles: ['admin'],
    });
  });

  it('is nobody without a session or with a broken token', async () => {
    session.auth.getClaims.mockResolvedValue({ data: null, error: null });
    expect(await getViewer()).toBeNull();
    session.auth.getClaims.mockResolvedValue({
      data: null,
      error: new Error('Invalid JWT signature'),
    });
    expect(await getViewer()).toBeNull();
  });

  it('never treats a busy sign-in service as signed out', async () => {
    session.auth.getClaims.mockResolvedValue({
      data: null,
      error: Object.assign(new Error('busy'), {
        name: 'AuthRetryableFetchError',
        __isAuthError: true,
      }),
    });
    await expect(getViewer()).rejects.toThrow();
    session.auth.getClaims.mockResolvedValue({
      data: null,
      error: Object.assign(new Error('rate limit'), { status: 429 }),
    });
    await expect(getViewer()).rejects.toThrow();
  });

  it('[R1.staff.invite-by-email] a participant with a pending staff invite can still use the site', async () => {
    session.rpc.mockResolvedValue({
      data: null,
      error: { message: 'NL_STAFF_CANNOT_PARTICIPATE' },
    });
    expect((await getViewer())?.roles).toEqual([]);
  });

  it('never treats a busy database as "no role" or "no profile"', async () => {
    session.rpc.mockResolvedValue({ data: null, error: { message: 'busy' } });
    await expect(getViewer()).rejects.toThrow();
    session.rpc.mockResolvedValue({ data: [], error: null });
    profileIs({ data: null, error: { message: 'busy' } });
    await expect(getViewer()).rejects.toThrow();
  });
});
