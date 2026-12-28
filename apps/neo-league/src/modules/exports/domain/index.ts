/** Exports (R8.export.*): CSV that opens correctly in Excel and Google Sheets. */

export type ExportKind =
  | 'registrations'
  | 'guest_list'
  | 'checkins'
  | 'submissions'
  | 'judge_scores'
  | 'leaderboard';

export const EXPORTS: { kind: ExportKind; label: string; hint: string }[] = [
  {
    kind: 'registrations',
    label: 'Registrations',
    hint: 'Every participant with team, status and role',
  },
  {
    kind: 'guest_list',
    label: 'RMIT Security guest list',
    hint: 'Members of teams still taking part: name, university, student ID',
  },
  {
    kind: 'checkins',
    label: 'Check-in list',
    hint: 'Who checked in, when and by whom (and undos)',
  },
  {
    kind: 'submissions',
    label: 'Submissions',
    hint: 'Every version with server time and submitter',
  },
  {
    kind: 'judge_scores',
    label: 'Raw judge scores',
    hint: 'Points per sub-criterion, overrides and flags',
  },
  {
    kind: 'leaderboard',
    label: 'Final leaderboard',
    hint: 'Rank, checkpoint scores, Speed Points, total',
  },
];

export function isExportKind(value: unknown): value is ExportKind {
  return EXPORTS.some((e) => e.kind === value);
}

function cell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const text = typeof value === 'string' ? value : String(value);
  // Quote when needed; a leading = + - @ tab or CR would run as a formula
  // in Excel or Sheets (OWASP CSV injection).
  const safe =
    /^[=+\-@\t\r]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text)
      ? `'${text}`
      : text;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** UTF-8 with a byte-order mark so Excel keeps Vietnamese letters; CRLF lines. */
export function toCsv(columns: string[], rows: unknown[][]): string {
  const lines = [columns, ...rows].map((r) => r.map(cell).join(','));
  return `﻿${lines.join('\r\n')}\r\n`;
}

export function exportFileName(kind: ExportKind, stamp: string): string {
  return `neo-league-${kind.replace('_', '-')}-${stamp}.csv`;
}
