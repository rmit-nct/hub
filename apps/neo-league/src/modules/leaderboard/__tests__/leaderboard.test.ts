import { describe, expect, it } from 'vitest';
import { lineAfter } from '../domain';

describe('boards', () => {
  it('[R7.board.admin] the Top 5 – Advancing line goes after the last team ranked 5th or better', () => {
    const ranks = [1, 2, 3, 4, 5, 6, 7];
    expect(ranks.map((_, i) => lineAfter(ranks, i))).toEqual([
      false,
      false,
      false,
      false,
      true,
      false,
      false,
    ]);
  });

  it('[R7.board.display] teams tied at 5th all stay above the line', () => {
    const ranks = [1, 2, 3, 4, 5, 5, 7];
    expect(ranks.findIndex((_, i) => lineAfter(ranks, i))).toBe(5);
  });

  it('[R7.board.own-scores] with fewer than five teams the line is after the last one', () => {
    const ranks = [1, 2, 2];
    expect(ranks.map((_, i) => lineAfter(ranks, i))).toEqual([
      false,
      false,
      true,
    ]);
  });
});
