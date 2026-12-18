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
