/** R3.withdraw.notice: shown to registered teams; no automatic penalty. */
export const DETERRENT_NOTICE =
  'If your team does not attend Hackathon Day on 17 April 2027 and has not withdrawn on the platform by 12 April, it may face consequences in future club events.';

export function withdrawConfirmText(deadlineText: string): string {
  return `Your team will be withdrawn from NEO League and its slot freed for another team. Every member will be emailed. Only an admin can reinstate the team, and only until ${deadlineText}.`;
}

/** Captain's reason is optional; an admin's is required (≥ 3 characters). */
export function isValidAdminReason(reason: string): boolean {
  return reason.trim().length >= 3;
}
