import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  AUTH_COPY,
  canSetNewPassword,
  clientIp,
  codeSignInMessage,
  confirmDestination,
  newPasswordSchema,
  resetRequestSchema,
  SIGN_IN_COPY,
  signInOutcome,
  signInSchema,
  signUpOutcome,
  signUpSchema,
} from '../domain';

const supabaseDir = join(__dirname, '../../../../supabase');
const config = readFileSync(join(supabaseDir, 'config.toml'), 'utf8');

function section(name: string): string {
  const start = config.indexOf(`[${name}]`);
  const next = config.indexOf('\n[', start + 1);
  return config.slice(start, next === -1 ? undefined : next);
}

function template(name: string): string {
  return readFileSync(join(supabaseDir, 'templates', `${name}.html`), 'utf8');
}

function firstError(result: {
  success: boolean;
  error?: { issues: { path: PropertyKey[]; message: string }[] };
}) {
  const issue = result.error?.issues[0];
  return issue
    ? { field: String(issue.path[0]), message: issue.message }
    : null;
}

const choose = { password: 'neoleague27', confirmPassword: 'neoleague27' };

describe('sign-in options', () => {
  it('[R1.auth.sign-in-options] Google and email sign-up are both enabled, and no other provider', () => {
    expect(section('auth.external.google')).toMatch(/enabled = true/);
    expect(section('auth.email')).toMatch(/enable_signup = true/);
    const enabledProviders = [
      ...config.matchAll(/\[auth\.external\.(\w+)\]\nenabled = true/g),
    ].map((m) => m[1]);
    expect(enabledProviders).toEqual(['google']);
  });

  it('[R1.auth.sign-in-options] the page offers Google first and explains RMIT accounts', () => {
    expect(SIGN_IN_COPY.button).toBe('Continue with Google');
    expect(SIGN_IN_COPY.hint).toContain('personal Google account');
    expect(SIGN_IN_COPY.hint).toContain('email and password');
    expect(SIGN_IN_COPY.rmitNote).toContain(
      'RMIT student accounts are Microsoft accounts'
    );
    expect(SIGN_IN_COPY.rmitNote).toContain('any email address');
  });
});

describe('email sign-up', () => {
  it('[R1.auth.email-sign-up] asks only for an email address and normalises it', () => {
    const v = signUpSchema.parse({
      email: ' Alice@Example.com ',
      password: 'ignored1',
    });
    expect(v).toEqual({ email: 'alice@example.com' });
    expect(
      firstError(signUpSchema.safeParse({ email: 'not-an-email' }))
    ).toEqual({ field: 'email', message: AUTH_COPY.invalidEmail });
  });

  it('[R1.auth.email-sign-up] names the failing field for weak or mismatched passwords', () => {
    const cases: [Partial<typeof choose>, string, string][] = [
      [
        { password: 'neo27', confirmPassword: 'neo27' },
        'password',
        'Use at least 8 characters.',
      ],
      [
        { password: 'neoleague', confirmPassword: 'neoleague' },
        'password',
        'Add at least one digit.',
      ],
      [
        { password: '12345678', confirmPassword: '12345678' },
        'password',
        'Add at least one letter.',
      ],
      [
        { confirmPassword: 'neoleague28' },
        'confirmPassword',
        'The passwords do not match.',
      ],
    ];
    for (const [patch, field, message] of cases) {
      expect(
        firstError(newPasswordSchema.safeParse({ ...choose, ...patch }))
      ).toEqual({ field, message });
    }
  });

  it('[R1.auth.email-sign-up] an address that already has an account gets the same "Check your inbox" screen', () => {
    expect(signUpOutcome(undefined)).toBe('check-inbox');
    expect(signUpOutcome('user_already_exists')).toBe('check-inbox');
    expect(signUpOutcome('email_exists')).toBe('check-inbox');
    // Throttled sends get the same screen; "Resend email" covers them.
    expect(signUpOutcome('over_email_send_rate_limit')).toBe('check-inbox');
    expect(signUpOutcome('unexpected_failure')).toBe('error');
  });

  it('[R1.auth.email-sign-up] Supabase Auth requires the confirmation link and the same password rule', () => {
    expect(section('auth.email')).toMatch(/enable_confirmations = true/);
    expect(section('auth')).toMatch(/minimum_password_length = 8/);
    expect(section('auth')).toMatch(/password_requirements = "letters_digits"/);
    expect(confirmDestination('email')).toBe('/choose-password');
    expect(confirmDestination('signup')).toBe('/choose-password');
    expect(confirmDestination('magiclink')).toBeNull();
    expect(confirmDestination(null)).toBeNull();
  });
});

describe('email sign-in', () => {
  it('[R1.auth.email-sign-in] a wrong email and a wrong password give the same single message', () => {
    expect(signInOutcome(undefined)).toBe('ok');
    expect(signInOutcome('invalid_credentials')).toBe('wrong-credentials');
    expect(signInOutcome('user_not_found')).toBe('wrong-credentials');
    expect(AUTH_COPY.wrongCredentials).toBe('Email or password is incorrect.');
  });

  it('[R1.auth.email-sign-in] an unconfirmed email is told to open the confirmation email', () => {
    expect(signInOutcome('email_not_confirmed')).toBe('not-confirmed');
    expect(AUTH_COPY.notConfirmed).toContain('confirmation email');
  });

  it('[R1.auth.email-sign-in] both fields are required', () => {
    expect(
      firstError(
        signInSchema.safeParse({ email: 'a@example.com', password: '' })
      )
    ).toEqual({ field: 'password', message: 'Enter your password.' });
  });
});

describe('password reset', () => {
  it('[R1.auth.password-reset] the reply never says whether an account exists', () => {
    expect(resetRequestSchema.parse({ email: ' Bob@Example.com ' }).email).toBe(
      'bob@example.com'
    );
    expect(AUTH_COPY.resetSent).toBe(
      'If an account exists, we sent a reset link. It works once and expires after 1 hour.'
    );
  });

  it('[R1.auth.password-reset] the link opens "Set a new password" and expires after 1 hour', () => {
    expect(confirmDestination('recovery')).toBe('/reset-password');
    expect(section('auth.email')).toMatch(/otp_expiry = 3600/);
  });

  it('[R1.auth.password-reset] Supabase Auth itself refuses a password change from an old session', () => {
    expect(section('auth.email')).toMatch(/secure_password_change = true/);
  });

  it('[R1.auth.password-reset] a new password follows the sign-up rules', () => {
    expect(
      firstError(
        newPasswordSchema.safeParse({
          password: 'short1',
          confirmPassword: 'short1',
        })
      )
    ).toEqual({ field: 'password', message: 'Use at least 8 characters.' });
    expect(
      newPasswordSchema.safeParse({
        password: 'newpass2027',
        confirmPassword: 'newpass2027',
      }).success
    ).toBe(true);
  });
});

describe('reset session', () => {
  const now = 1_800_000_000;
  it('[R1.auth.password-reset] only a session from an emailed link in the last hour may set a password', () => {
    expect(
      canSetNewPassword([{ method: 'otp', timestamp: now - 600 }], now)
    ).toBe(true);
    expect(
      canSetNewPassword([{ method: 'otp', timestamp: now - 3601 }], now)
    ).toBe(false);
    expect(canSetNewPassword([{ method: 'oauth', timestamp: now }], now)).toBe(
      false
    );
    expect(
      canSetNewPassword([{ method: 'password', timestamp: now }], now)
    ).toBe(false);
    expect(canSetNewPassword(['otp'], now)).toBe(false);
    expect(canSetNewPassword(undefined, now)).toBe(false);
  });
});

describe('account emails', () => {
  for (const name of ['confirmation', 'recovery']) {
    it(`[R1.auth.email-delivery] the ${name} email uses NEO League wording and a one-time link to /auth/confirm`, () => {
      const html = template(name);
      expect(html).toContain('NEO League');
      expect(html).toContain(
        '{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}'
      );
      expect(html).toContain('press Continue');
      expect(html).toContain('If you did not ask for this');
      expect(html).toContain('neoculturetechclub.sgs@rmit.edu.vn');
    });
  }

  it('[R1.auth.email-delivery] local Supabase uses its templates and catches mail in the mail viewer', () => {
    expect(section('auth.email.template.confirmation')).toContain(
      './supabase/templates/confirmation.html'
    );
    expect(section('auth.email.template.recovery')).toContain(
      './supabase/templates/recovery.html'
    );
    expect(section('local_smtp')).toMatch(/enabled = true/);
    expect(config).not.toMatch(/^\[auth\.email\.smtp\]/m);
  });
});

describe('[R3.checkin.one-time-code] one-time code sign-in', () => {
  const from = (values: Record<string, string>) => (name: string) =>
    values[name] ?? null;

  it('counts wrong codes against the network the request came from', () => {
    expect(clientIp(from({ 'x-real-ip': '203.0.113.9' }))).toBe('203.0.113.9');
    expect(
      clientIp(from({ 'x-forwarded-for': ' 198.51.100.7 , 10.0.0.1' }))
    ).toBe('198.51.100.7');
    expect(clientIp(from({}))).toBe('unknown');
  });

  it('counts an IPv6 network by its /64 prefix, so one device cannot rotate addresses', () => {
    expect(clientIp(from({ 'x-real-ip': '2001:db8:1:2:a:b:c:d' }))).toBe(
      '2001:db8:1:2::/64'
    );
    expect(clientIp(from({ 'x-real-ip': '2001:DB8::1' }))).toBe(
      '2001:db8:0:0::/64'
    );
    expect(clientIp(from({ 'x-real-ip': '::ffff:198.51.100.7' }))).toBe(
      '198.51.100.7'
    );
  });

  it('tells a locked-out network to wait, and everything else one message', () => {
    expect(codeSignInMessage('rate_limited')).toBe(
      'Too many wrong codes. Wait 5 minutes and try again.'
    );
    expect(codeSignInMessage('invalid')).toBe(AUTH_COPY.codeInvalid);
    expect(codeSignInMessage('retry')).toBe(AUTH_COPY.tryAgain);
  });
});
