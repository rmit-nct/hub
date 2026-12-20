import { describe, expect, it } from 'vitest';
import { formatEventTime, isBefore } from '.';

describe('clock', () => {
  it('formats deadlines in Vietnam time', () => {
    expect(formatEventTime('2027-04-04T16:59:59Z')).toBe(
      'Sun, 4 Apr 2027, 23:59 (Vietnam time)'
    );
  });

  it('compares against a given instant', () => {
    expect(
      isBefore('2027-02-21T17:00:00Z', new Date('2027-02-21T16:59:59Z'))
    ).toBe(true);
    expect(
      isBefore('2027-02-21T17:00:00Z', new Date('2027-02-21T17:00:00Z'))
    ).toBe(false);
  });
});

describe('event clock helpers', () => {
  it('shows times of day and form values in Vietnam time', async () => {
    const { formatEventClock, toEventLocalInput } = await import('.');
    expect(formatEventClock('2027-04-17T05:00:00Z')).toBe('12:00:00');
    expect(toEventLocalInput('2027-04-17T16:59:59Z')).toBe(
      '2027-04-17T23:59:59'
    );
  });
});
