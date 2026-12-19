import { describe, expect, it } from 'vitest';
import { CONSENT_TEXT, PARTICIPANT_TERMS, profileSchema } from '../domain';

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

  it('[R1.profile.fields] the consent says an AI may suggest scores, and only judges decide', () => {
    expect(CONSENT_TEXT).toContain(
      "My team's submissions may also be read by an AI service that suggests scores and feedback to the judges; only the judges decide the scores."
    );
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
