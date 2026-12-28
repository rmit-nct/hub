import { describe, expect, it } from 'vitest';
import {
  finderCardSchema,
  leftInPool,
  lookingForSchema,
  needsCommitment,
  requestMessageSchema,
  stillGrouped,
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

describe('[R2.match.new-teams-balanced] people left for admins', () => {
  const people = ['a', 'b', 'c', 'd'].map((user_id) => ({ user_id }));

  it('[R2.match.new-teams-balanced] lists everyone without a team or a group', () => {
    expect(leftInPool(people, ['a'], ['b']).map((p) => p.user_id)).toEqual([
      'c',
      'd',
    ]);
  });

  it('[R2.match.preview] a person moved out of the draft is listed again', () => {
    expect(leftInPool(people, ['a', 'b', 'c', 'd'], [])).toEqual([]);
    expect(leftInPool(people, ['a', 'b', 'c'], [])).toEqual([{ user_id: 'd' }]);
  });

  it('[R2.match.new-teams-balanced] someone who declined, or whose group fell apart, is listed', () => {
    const proposals = [
      { user_id: 'a', status: 'accepted' },
      { user_id: 'b', status: 'proposed' },
      { user_id: 'c', status: 'declined' },
    ];
    expect(stillGrouped(proposals, false)).toEqual(['a', 'b']);
    // Once the accept window is over, only a real team counts.
    expect(stillGrouped(proposals, true)).toEqual([]);
  });
});
