/** Emails the platform sends (R9.notify.outbox). */
export const EMAIL_LABELS: Record<string, string> = {
  team_withdrawn: 'Team withdrawn',
  team_dissolved: 'Team dissolved',
  withdraw_reminder: 'Withdrawal reminder',
  checkin_reminder: 'Check-in reminder',
};

export function emailLabel(template: string): string {
  return EMAIL_LABELS[template] ?? template;
}
