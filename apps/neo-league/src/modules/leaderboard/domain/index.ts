/** Leaderboard (R7.board.*): presentation rules only; ranks come from SQL. */

/** The first five places advance; ties at 5th all advance. */
export const ADVANCING = 5;

/** True when the "Top 5 – Advancing" line goes after this row. */
export function lineAfter(ranks: number[], index: number): boolean {
  const here = ranks[index];
  const next = ranks[index + 1];
  return (
    here !== undefined &&
    here <= ADVANCING &&
    (next === undefined || next > ADVANCING)
  );
}
