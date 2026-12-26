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

describe('live board', () => {
  it('[R7.board.movement] arrows show places gained or lost, and new teams', async () => {
    const { movementLabel } = await import('../domain');
    expect(movementLabel(3, false)).toBe('▲3');
    expect(movementLabel(-2, false)).toBe('▼2');
    expect(movementLabel(0, true)).toBe('new');
    expect(movementLabel(0, false)).toBe('');
  });

  it('[R7.board.freeze] the board moves from live to frozen, revealing and final', async () => {
    const { boardPhase } = await import('../domain');
    const base = {
      server_now: '',
      freeze_at: '',
      reveal_at: '',
      locked: false,
      reveal_step: 0,
      reveal_steps: 4,
      reveal_started: false,
      reveal_finished: false,
      teams: 8,
      frozen: false,
    };
    expect(boardPhase(base)).toBe('live');
    expect(boardPhase({ ...base, frozen: true })).toBe('frozen');
    expect(
      boardPhase({ ...base, frozen: true, locked: true, reveal_started: true })
    ).toBe('revealing');
    expect(
      boardPhase({ ...base, reveal_started: true, reveal_finished: true })
    ).toBe('final');
  });

  it('[R7.board.reveal] the Reveal has one step per team ranked below 5th and one for the Top 5', () => {
    // Mirrors nl_reveal_steps (tested with ties in pgTAP).
    const steps = (ranks: number[]) =>
      ranks.filter((r) => r > 5).length + (ranks.length > 0 ? 1 : 0);
    expect(steps([])).toBe(0);
    expect(steps([1, 2, 3, 4, 5, 6, 7, 8])).toBe(4);
    expect(steps([1, 2, 3, 4, 5, 5, 7, 7])).toBe(3);
  });
});

describe('changing the Freeze and Reveal times', () => {
  it('[R7.board.change-times] says which time was refused', async () => {
    const { timesProblem } = await import('../domain');
    const bad = (field: string) =>
      timesProblem({ code: 'NL_INVALID_FIELD', field });
    expect(bad('freeze_at')).toMatch(/Freeze must be in the future/);
    expect(bad('reveal_at')).toMatch(/after the Freeze/);
    expect(timesProblem({ code: 'NL_FREEZE_STARTED', field: null })).toBeNull();
  });
});
