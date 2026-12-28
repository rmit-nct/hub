import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { formatScore, ordinal, overrideProblem } from '../domain';

describe('score display', () => {
  it('[R6.score.judge-score] scores are shown with one decimal (D23)', () => {
    expect(formatScore(17.5)).toBe('17.5');
    expect(formatScore('20')).toBe('20.0');
    expect(formatScore(null)).toBe('—');
  });

  it('[R6.score.speed] Speed Points places read 1st to 5th', () => {
    expect([1, 2, 3, 4, 5, 11, 12, 21].map(ordinal)).toEqual([
      '1st',
      '2nd',
      '3rd',
      '4th',
      '5th',
      '11th',
      '12th',
      '21st',
    ]);
  });

  it('[R6.score.override] an override is a score with at most one decimal, within the maximum', () => {
    expect(overrideProblem('17.5', 25)).toBeNull();
    expect(overrideProblem('26', 25)).toContain('above 25');
    expect(overrideProblem('17.55', 25)).toContain('like 17');
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 250 }), (tenths) => {
        const v = (tenths / 10).toFixed(1);
        expect(overrideProblem(v, 25) === null).toBe(Number(v) <= 25);
      })
    );
  });
});
