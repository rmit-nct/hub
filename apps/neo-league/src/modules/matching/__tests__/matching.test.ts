import { describe, expect, it } from 'vitest';
import {
  finderCardSchema,
  lookingForSchema,
  needsCommitment,
  requestMessageSchema,
} from '../domain';

describe('matching domain', () => {
  it('[R2.finder.solo-card] the intro is one line of at most 140 characters', () => {
    expect(
      finderCardSchema.safeParse({ intro: 'x'.repeat(140), published: true })
        .success
    ).toBe(true);
    expect(
      finderCardSchema.safeParse({ intro: 'x'.repeat(141), published: true })
        .success
    ).toBe(false);
  });

  it('[R2.finder.open-team] "looking for" is at most 200 characters', () => {
    expect(lookingForSchema.safeParse('x'.repeat(201)).success).toBe(false);
  });

  it('[R2.finder.request-to-join] a request message is optional and at most 280 characters', () => {
    expect(requestMessageSchema.safeParse('').success).toBe(true);
    expect(requestMessageSchema.safeParse('x'.repeat(281)).success).toBe(false);
  });

  it('[R2.match.accept-window] accepting needs the commitment tick; declining does not', () => {
    expect(needsCommitment(true)).toBe(true);
    expect(needsCommitment(false)).toBe(false);
  });
});
