import { describe, expect, it } from 'vitest';
import { queueFilterFrom, scoreProblem, scoreTotal } from '../domain';

const criteria = [
  { id: 'a', label: 'Insight', max_points: 10 },
  { id: 'b', label: 'Target users', max_points: 8 },
  { id: 'c', label: 'Relevance', max_points: 7 },
];

describe('judge scoring form', () => {
  it('[R5.judge.score] every sub-criterion needs a whole number from 0 to its maximum', () => {
    expect(scoreProblem(criteria, { a: 10, b: 8 })).toBe(
      'Give a score for Relevance.'
    );
    expect(scoreProblem(criteria, { a: 11, b: 8, c: 7 })).toBe(
      'Insight takes 0 to 10 points.'
    );
    expect(scoreProblem(criteria, { a: 2.5, b: 8, c: 7 })).toBe(
      'Insight takes 0 to 10 points.'
    );
    expect(scoreProblem(criteria, { a: 0, b: 8, c: 7 })).toBeNull();
  });

  it('[R5.judge.score] the total updates from the tapped values', () => {
    expect(scoreTotal(criteria, { a: 9, b: 6, c: 5 })).toBe(20);
    expect(scoreTotal(criteria, { a: 9 })).toBe(9);
  });

  it('[R5.judge.queue] the queue opens on "to score" unless another filter is chosen', () => {
    expect(queueFilterFrom(undefined)).toBe('to-score');
    expect(queueFilterFrom('scored')).toBe('scored');
    expect(queueFilterFrom('anything')).toBe('to-score');
  });
});
