import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { now } from '@/shared/clock';

const repo = vi.hoisted(() => ({
  createEmailAccount: vi.fn(),
  resendConfirmation: vi.fn(),
  sendPasswordReset: vi.fn(),
  updatePassword: vi.fn(),
  scramblePassword: vi.fn(),
  sessionAuthMethods: vi.fn(),
  verifyEmailToken: vi.fn(),
  signOut: vi.fn(),
  exchangeCode: vi.fn(),
}));
vi.mock('../infrastructure/repository', () => repo);
const nav = vi.hoisted(() => ({
  redirect: vi.fn((to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  }),
}));
vi.mock('next/navigation', () => nav);

const { AUTH_REPLY_MS } = await import('../domain');
const {
  continueEmailLink,
  requestPasswordReset,
  resendConfirmationEmail,
  setNewPassword,
  signUpWithEmail,
} = await import('../application/email-auth');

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

/** Runs an action under fake timers and reports how long it took. */
async function timed<T>(run: () => Promise<T>) {
  const start = now().getTime();
  const pending = run();
  await vi.runAllTimersAsync();
  const result = await pending;
  return { result, ms: now().getTime() - start };
}

describe('email auth actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it('[R1.auth.email-sign-in] "Resend email" replies the same whether or not Supabase sent anything', async () => {
    repo.resendConfirmation.mockResolvedValueOnce(undefined);
    const sent = await timed(() =>
      resendConfirmationEmail(idle, form({ email: 'a@example.com' }))
    );
    repo.resendConfirmation.mockResolvedValueOnce('over_email_send_rate_limit');
    const throttled = await timed(() =>
      resendConfirmationEmail(idle, form({ email: 'a@example.com' }))
    );
    expect(throttled.result).toEqual(sent.result);
  });

  it('[R1.auth.email-sign-up] sign-up sends only the address; no password is set before it is confirmed', async () => {
    repo.createEmailAccount.mockResolvedValueOnce(undefined);
    const { result } = await timed(() =>
      signUpWithEmail(
        idle,
        form({ email: ' B@Example.com ', password: 'attacker1' })
      )
    );
    expect(repo.createEmailAccount).toHaveBeenCalledWith('b@example.com');
    expect(result.status).toBe('check-inbox');
  });

  it('[R1.auth.email-sign-up] sign-up, resend and reset take the same minimum time, so timing reveals nothing', async () => {
    for (const fn of [
      repo.createEmailAccount,
      repo.resendConfirmation,
      repo.sendPasswordReset,
    ]) {
      fn.mockResolvedValue(undefined);
    }
    const email = form({ email: 'c@example.com' });
    const runs = [
      await timed(() => signUpWithEmail(idle, email)),
      await timed(() => resendConfirmationEmail(idle, email)),
      await timed(() => requestPasswordReset(idle, email)),
    ];
    for (const { ms } of runs) expect(ms).toBeGreaterThanOrEqual(AUTH_REPLY_MS);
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

describe('emailed links', () => {
  beforeEach(() => vi.clearAllMocks());

  const press = (type: string) =>
    continueEmailLink(form({ token_hash: 'abc', type })).catch(
      (e: Error) => e.message
    );

  it('[R1.auth.email-sign-up] "Continue" confirms the address, drops any earlier password, then asks for one', async () => {
    repo.verifyEmailToken.mockResolvedValueOnce(true);
    repo.scramblePassword.mockResolvedValueOnce(undefined);
    expect(await press('email')).toBe('NEXT_REDIRECT /choose-password');
    expect(repo.verifyEmailToken).toHaveBeenCalledWith('abc', 'email');
    expect(repo.scramblePassword).toHaveBeenCalledOnce();
  });

  it('[R1.auth.email-sign-up] a failed attempt to drop the earlier password is retried', async () => {
    repo.verifyEmailToken.mockResolvedValueOnce(true);
    repo.scramblePassword
      .mockResolvedValueOnce('unexpected_failure')
      .mockResolvedValueOnce(undefined);
    expect(await press('email')).toBe('NEXT_REDIRECT /choose-password');
    expect(repo.scramblePassword).toHaveBeenCalledTimes(2);
  });

  it('[R1.auth.email-sign-up] if the earlier password cannot be dropped, the owner still goes on to choose one', async () => {
    // Choosing a password on the next page replaces the earlier one too.
    repo.verifyEmailToken.mockResolvedValueOnce(true);
    repo.scramblePassword.mockResolvedValue('unexpected_failure');
    expect(await press('email')).toBe('NEXT_REDIRECT /choose-password');
    expect(repo.scramblePassword).toHaveBeenCalledTimes(3);
    expect(repo.signOut).not.toHaveBeenCalled();
  });

  it('[R1.auth.password-reset] "Continue" on a reset link drops the earlier password and opens "Set a new password"', async () => {
    // Supabase also confirms an unconfirmed address when its reset link is
    // used, so a password someone set before must stop working here too.
    repo.verifyEmailToken.mockResolvedValueOnce(true);
    repo.scramblePassword.mockResolvedValueOnce(undefined);
    expect(await press('recovery')).toBe('NEXT_REDIRECT /reset-password');
    expect(repo.verifyEmailToken).toHaveBeenCalledWith('abc', 'recovery');
    expect(repo.scramblePassword).toHaveBeenCalledOnce();
  });

  it('[R1.auth.password-reset] a used or unknown link goes back to sign-in with an error', async () => {
    repo.verifyEmailToken.mockResolvedValueOnce(false);
    expect(await press('recovery')).toBe('NEXT_REDIRECT /sign-in?error=link');
    expect(await press('magiclink')).toBe('NEXT_REDIRECT /sign-in?error=link');
  });
});
