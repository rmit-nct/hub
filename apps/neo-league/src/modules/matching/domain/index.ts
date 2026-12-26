import { z } from 'zod';

export const finderCardSchema = z.object({
  intro: z.string().trim().max(140, 'Keep your intro to 140 characters.'),
  published: z.boolean(),
});

export const lookingForSchema = z
  .string()
  .trim()
  .max(200, 'Keep it to 200 characters.');
export const requestMessageSchema = z
  .string()
  .trim()
  .max(280, 'Keep your message to 280 characters.');

/** Matching never needs the commitment for a decline, only for an accept (D12). */
export function needsCommitment(accept: boolean): boolean {
  return accept;
}

/** People with a profile who have neither a team nor a group in the run (R2.match.new-teams-balanced). */
export function leftInPool<T extends { user_id: string }>(
  people: T[],
  grouped: string[],
  inTeam: string[]
): T[] {
  const placed = new Set([...grouped, ...inTeam]);
  return people.filter((p) => !placed.has(p.user_id));
}

/** Who still holds a place in the run: nobody who declined, and nobody once teams were made. */
export function stillGrouped(
  proposals: { user_id: string; status: string }[],
  finalized: boolean
): string[] {
  if (finalized) return [];
  return proposals.filter((p) => p.status !== 'declined').map((p) => p.user_id);
}
