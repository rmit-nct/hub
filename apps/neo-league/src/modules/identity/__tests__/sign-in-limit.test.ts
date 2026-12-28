import { beforeEach, describe, expect, it, vi } from 'vitest';

const service = vi.hoisted(() => ({ rpc: vi.fn() }));
const auth = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  updateUser: vi.fn(),
}));
vi.mock('@/shared/db', () => ({
  createServiceSupabase: () => service,
  createServerSupabase: async () => ({ auth }),
}));

const { signInWithPassword, updatePassword } = await import(
  '../infrastructure/repository'
);
const settled = () =>
  service.rpc.mock.calls.filter(([fn]) => fn === 'nl_sign_in_settle');

describe('[R1.auth.sign-in-limit] wrong passwords per email', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    service.rpc.mockResolvedValue({ data: true, error: null });
    auth.signInWithPassword.mockResolvedValue({ error: null });
  });

  it('over the limit, the password is not even checked', async () => {
    service.rpc.mockResolvedValueOnce({ data: false, error: null });
    expect(await signInWithPassword('a@b.co', 'x')).toBe('nl_too_many_tries');
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it('a wrong password stays counted; signing in forgets the tries', async () => {
    auth.signInWithPassword.mockResolvedValueOnce({
      error: { code: 'invalid_credentials' },
    });
    expect(await signInWithPassword('a@b.co', 'x')).toBe('invalid_credentials');
    expect(settled()).toEqual([]);
    expect(await signInWithPassword('a@b.co', 'x')).toBeUndefined();
    expect(settled()[0]?.[1]).toEqual({ p_email: 'a@b.co', p_signed_in: true });
  });

  it('a busy sign-in service does not use up a try', async () => {
    auth.signInWithPassword.mockResolvedValueOnce({
      error: { code: 'over_request_rate_limit' },
    });
    await signInWithPassword('a@b.co', 'x');
    expect(settled()[0]?.[1]).toEqual({
      p_email: 'a@b.co',
      p_signed_in: false,
    });
  });

  it('a new password forgets the tries', async () => {
    auth.updateUser.mockResolvedValue({
      data: { user: { email: 'a@b.co' } },
      error: null,
    });
    expect(await updatePassword('Newpass123')).toBeUndefined();
    expect(settled()[0]?.[1]).toEqual({ p_email: 'a@b.co', p_signed_in: true });
  });

  it('people can still sign in when the counter itself fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    service.rpc.mockRejectedValue(new Error('down'));
    expect(await signInWithPassword('a@b.co', 'x')).toBeUndefined();
  });
});
