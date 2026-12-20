import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  checkpointState,
  formatCountdown,
  parseRubric,
  vnLocalToIso,
} from '../domain';

describe('checkpoint windows', () => {
  it('[R4.control.windows] the closing second already counts as closed', () => {
    expect(checkpointState(1000, 2000, 1999)).toBe('open');
    expect(checkpointState(1000, 2000, 2000)).toBe('closed');
    expect(checkpointState(1000, 2000, 999)).toBe('upcoming');
  });

  it('[R4.control.windows] at any instant a time is in exactly one state', () => {
    fc.assert(
      fc.property(fc.integer(), fc.nat(), fc.integer(), (opens, len, at) => {
        const closes = opens + len + 1;
        const s = checkpointState(opens, closes, at);
        expect(s === 'open').toBe(at >= opens && at < closes);
      })
    );
  });
});

describe('admin times', () => {
  it('[R8.control.adjust-window] the admin form is read as Vietnam time', () => {
    expect(vnLocalToIso('2027-04-17T12:30')).toBe('2027-04-17T12:30:00+07:00');
    expect(vnLocalToIso('2027-04-17T25:00')).toBeNull();
    expect(vnLocalToIso('tomorrow')).toBeNull();
  });
});

describe('status banner', () => {
  it('[R4.control.status-banner] the countdown reads h:mm:ss, then m:ss, and never goes negative', () => {
    expect(formatCountdown(3_909_000)).toBe('1:05:09');
    expect(formatCountdown(724_000)).toBe('12:04');
    expect(formatCountdown(-5000)).toBe('0:00');
  });
});

describe('rubric form', () => {
  const rows = (...pairs: [string, string][]) =>
    pairs.map(([label, points]) => ({ label, points }));

  it('[R5.control.rubric-config] blank rows are ignored and the maxima must add up to the checkpoint maximum', () => {
    expect(
      parseRubric(
        rows(
          ['Insight', '10'],
          ['Target users', '8'],
          ['Relevance', '7'],
          ['', '']
        ),
        25
      )
    ).toEqual({
      ok: true,
      criteria: [
        { label: 'Insight', max_points: 10 },
        { label: 'Target users', max_points: 8 },
        { label: 'Relevance', max_points: 7 },
      ],
    });
    const short = parseRubric(rows(['Insight', '10'], ['Users', '10']), 25);
    expect(short.ok).toBe(false);
    expect(!short.ok && short.message).toContain('must add up to 25');
  });

  it('[R5.control.rubric-config] each sub-criterion needs a name and 1–50 points', () => {
    expect(parseRubric(rows(['X', '25']), 25).ok).toBe(false);
    expect(parseRubric(rows(['Demo', '0']), 25).ok).toBe(false);
    expect(parseRubric(rows(['Demo', 'ten']), 25).ok).toBe(false);
  });
});
