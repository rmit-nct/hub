/** Scoring (R6.score.*): display rules; official results come from SQL views. */

/** D23: every score is shown with one decimal, e.g. 17.5. */
export function formatScore(value: number | string | null): string {
  if (value === null || value === '') return '—';
  return Number(value).toFixed(1);
}

/** "1st" … "5th" for Speed Points places. */
export function ordinal(place: number): string {
  const s =
    place % 100 >= 11 && place % 100 <= 13
      ? 'th'
      : (['th', 'st', 'nd', 'rd'][place % 10] ?? 'th');
  return `${place}${s}`;
}

/** R6.score.override: whole or half points … one decimal, within the maximum. */
export function overrideProblem(text: string, maxScore: number): string | null {
  if (!/^\d{1,2}(\.\d)?$/.test(text.trim()))
    return 'Enter a score like 17 or 17.5.';
  const v = Number(text);
  return v > maxScore ? `The score cannot be above ${maxScore}.` : null;
}
