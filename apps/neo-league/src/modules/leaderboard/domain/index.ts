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

/** R7.board.movement: "▲3", "▼2", "new", or nothing. */
export function movementLabel(moved: number, isNew: boolean): string {
  if (isNew) return 'new';
  if (moved > 0) return `▲${moved}`;
  if (moved < 0) return `▼${-moved}`;
  return '';
}

export interface BoardState {
  server_now: string;
  frozen: boolean;
  freeze_at: string;
  reveal_at: string;
  locked: boolean;
  reveal_step: number;
  reveal_steps: number;
  reveal_started: boolean;
  reveal_finished: boolean;
  teams: number;
}

/** Says which time is wrong (R7.board.change-times), or null for other errors. */
export function timesProblem(e: {
  code: string;
  field: string | null;
}): string | null {
  if (e.code !== 'NL_INVALID_FIELD') return null;
  if (e.field === 'freeze_at') return 'The Freeze must be in the future.';
  if (e.field === 'reveal_at') {
    return 'The Reveal must be in the future and after the Freeze.';
  }
  return null;
}

/** What the board's header says about the day (R7.board.freeze, R7.board.reveal). */
export function boardPhase(
  s: BoardState
): 'live' | 'frozen' | 'revealing' | 'final' {
  if (s.reveal_finished) return 'final';
  if (s.reveal_started) return 'revealing';
  return s.frozen ? 'frozen' : 'live';
}
