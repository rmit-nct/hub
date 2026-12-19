import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CONSENT_TEXT,
  PARTICIPANT_TERMS,
  profileSchema,
  SIGN_IN_COPY,
} from '../domain';

const config = readFileSync(
  join(__dirname, '../../../../supabase/config.toml'),
  'utf8'
);

function section(name: string): string {
  const start = config.indexOf(`[${name}]`);
  const next = config.indexOf('\n[', start + 1);
  return config.slice(start, next === -1 ? undefined : next);
}

const valid = {
  fullName: ' Alice  Nguyen ',
  university: 'RMIT University Vietnam',
  studentId: 's 3912345',
  background: 'tech' as const,
  isAdult: true as const,
  isUndergrad: true as const,
  consent: true,
};

describe('identity', () => {
  it('[R1.auth.google-only] Google is the only sign-in method enabled in Supabase Auth', () => {
    expect(section('auth.external.google')).toMatch(/enabled = true/);
    expect(section('auth.email')).toMatch(/enable_signup = false/);
    const enabledProviders = [
      ...config.matchAll(/\[auth\.external\.(\w+)\]\nenabled = true/g),
    ].map((m) => m[1]);
    expect(enabledProviders).toEqual(['google']);
  });

  it('[R1.auth.google-only] the sign-in page asks for a personal Google account and explains RMIT accounts', () => {
    expect(SIGN_IN_COPY.button).toBe('Continue with Google');
    expect(SIGN_IN_COPY.hint).toContain('personal Google account');
    expect(SIGN_IN_COPY.rmitNote).toContain(
      'RMIT student accounts are Microsoft accounts'
    );
  });

  it('[R1.profile.fields] the form normalises and accepts a valid profile', () => {
    const v = profileSchema.parse(valid);
    expect(v.fullName).toBe('Alice Nguyen');
    expect(v.studentId).toBe('S3912345');
  });

  it('[R1.profile.fields] the one terms dialog covers age, enrolment and the data-processing consent', () => {
    expect(PARTICIPANT_TERMS).toEqual([
      'I am 18 or older.',
      'I am currently enrolled as an undergraduate.',
      CONSENT_TEXT,
    ]);
  });

  it('[R1.profile.fields] each rule names its field', () => {
    const fail = (patch: object) =>
      profileSchema
        .safeParse({ ...valid, ...patch })
        .error?.issues.map((i) => i.path[0]);
    expect(fail({ fullName: 'A' })).toEqual(['fullName']);
    expect(fail({ studentId: 'ab' })).toEqual(['studentId']);
    expect(fail({ background: 'art' })).toEqual(['background']);
    expect(fail({ isAdult: false })).toEqual(['isAdult']);
    expect(fail({ isUndergrad: false })).toEqual(['isUndergrad']);
    expect(fail({ university: '__other__', universityOther: '' })).toEqual([
      'universityOther',
    ]);
  });
});
