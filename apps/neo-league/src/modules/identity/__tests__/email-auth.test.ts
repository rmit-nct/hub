import { beforeEach, describe, expect, it, vi } from 'vitest';

const repo = vi.hoisted(() => ({
  resendConfirmation: vi.fn(),
  updatePassword: vi.fn(),
  sessionAuthMethods: vi.fn(),
}));
vi.mock('../infrastructure/repository', () => repo);
vi.mock('next/navigation', () => ({
  redirect: vi.fn(() => {
    throw new Error('NEXT_REDIRECT');
  }),
}));

const { resendConfirmationEmail, setNewPassword } = await import(
  '../application/email-auth'
);

const idle = {
  status: 'not-confirmed' as const,
  message: null,
  fieldErrors: {},
  email: 'a@example.com',
};
const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};

describe('email auth actions', () => {
  beforeEach(() => vi.clearAllMocks());

  it('[R1.auth.email-sign-in] "Resend email" replies the same whether or not Supabase sent anything', async () => {
    repo.resendConfirmation.mockResolvedValueOnce(undefined);
    const sent = await resendConfirmationEmail(
      idle,
      form({ email: 'a@example.com' })
    );
    repo.resendConfirmation.mockResolvedValueOnce('over_email_send_rate_limit');
    const throttled = await resendConfirmationEmail(
      idle,
      form({ email: 'a@example.com' })
    );
    expect(throttled).toEqual(sent);
  });

  it('[R1.auth.password-reset] a session that did not come from a reset link cannot set a password', async () => {
    repo.sessionAuthMethods.mockResolvedValueOnce([
      { method: 'oauth', timestamp: 0 },
    ]);
    const r = await setNewPassword(
      idle,
      form({ password: 'newpass2027', confirmPassword: 'newpass2027' })
    );
    expect(repo.updatePassword).not.toHaveBeenCalled();
    expect(r.status).toBe('error');
  });
});
