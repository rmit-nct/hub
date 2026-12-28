/** Judging (R5.judge.*): rules that need no I/O. */

export type CheckpointKey = 'cp1' | 'cp2' | 'cp3';

export interface Criterion {
  id: string;
  label: string;
  max_points: number;
}

/** D23: whole points per sub-criterion, 0..max; every one must be given. */
export function scoreProblem(
  criteria: Criterion[],
  points: Record<string, number | undefined>
): string | null {
  for (const c of criteria) {
    const v = points[c.id];
    if (v === undefined) return `Give a score for ${c.label}.`;
    if (!Number.isInteger(v) || v < 0 || v > c.max_points) {
      return `${c.label} takes 0 to ${c.max_points} points.`;
    }
  }
  return null;
}

export function scoreTotal(
  criteria: Criterion[],
  points: Record<string, number | undefined>
): number {
  return criteria.reduce((sum, c) => sum + (points[c.id] ?? 0), 0);
}

export type QueueFilter = 'to-score' | 'scored' | 'all';

export function queueFilterFrom(value: unknown): QueueFilter {
  return value === 'scored' || value === 'all' ? value : 'to-score';
}
