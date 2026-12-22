import { beforeEach, describe, expect, it, vi } from 'vitest';

const service = vi.hoisted(() => ({
  rpc: vi.fn(),
  auth: { admin: { generateLink: vi.fn() } },
}));
const session = vi.hoisted(() => ({ auth: { verifyOtp: vi.fn() } }));
vi.mock('@/shared/db', () => ({
  createServiceSupabase: () => service,
  createServerSupabase: async () => session,
}));

const { signInWithLoginCode } = await import('../infrastructure/repository');

const accepted = { data: 'lan@example.com', error: null };
const link = {
  data: { properties: { hashed_token: 'h' } },
  error: null,
};
const released = () =>
  service.rpc.mock.calls.filter(([fn]) => fn === 'nl_release_login_code');

describe('[R3.checkin.one-time-code] signing in with a one-time code', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    service.rpc.mockResolvedValue({ data: null, error: null });
  });

  it('signs in when the code is accepted and the session starts', async () => {
    service.rpc.mockResolvedValueOnce(accepted);
    service.auth.admin.generateLink.mockResolvedValue(link);
    session.auth.verifyOtp.mockResolvedValue({ error: null });
    expect(await signInWithLoginCode('ABCD2345', '203.0.113.9')).toBe('ok');
    expect(service.rpc).toHaveBeenCalledWith('nl_redeem_login_code', {
      p_code: 'ABCD2345',
      p_ip: '203.0.113.9',
    });
    expect(released()).toEqual([]);
  });

  it('gives the code back for another try when the session does not start', async () => {
    service.rpc.mockResolvedValueOnce(accepted);
    service.auth.admin.generateLink.mockResolvedValue(link);
    session.auth.verifyOtp.mockResolvedValue({ error: { message: 'x' } });
    expect(await signInWithLoginCode('ABCD2345', 'ip')).toBe('retry');
    expect(released()).toEqual([
      ['nl_release_login_code', { p_code: 'ABCD2345' }],
    ]);
  });

  it('gives it back too when starting the session throws', async () => {
    service.rpc.mockResolvedValueOnce(accepted);
    service.auth.admin.generateLink.mockRejectedValue(new Error('network'));
    expect(await signInWithLoginCode('ABCD2345', 'ip')).toBe('retry');
    expect(released()).toHaveLength(1);
  });

  it('tells a network that is locked out to wait', async () => {
    service.rpc.mockResolvedValueOnce({
      data: null,
      error: { message: 'NL_CODE_RATE_LIMITED' },
    });
    expect(await signInWithLoginCode('ABCD2345', 'ip')).toBe('rate_limited');
  });

  it('refuses a code the database does not accept, without giving anything back', async () => {
    expect(await signInWithLoginCode('ZZZZZZZZ', 'ip')).toBe('invalid');
    expect(released()).toEqual([]);
  });
});
