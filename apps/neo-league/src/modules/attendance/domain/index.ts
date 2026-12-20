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

/** R3.checkin.qr: "K7Q2M9XP" → "K7Q2-M9XP", easier to read out at the desk. */
export function formatCheckinCode(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

/**
 * What the QR code holds: a link to the scanner, so staff can scan it with
 * any phone camera. Only check-in staff and admins can use the page.
 */
export function checkinLink(origin: string, code: string): string {
  return `${origin}/checkin?code=${encodeURIComponent(code)}`;
}

/** R3.checkin.scan: why staff must not check this person in, or null. */
export function checkinRefusal(teamStatus: string | null): string | null {
  switch (teamStatus) {
    case 'registered':
      return null;
    case 'withdrawn':
      return 'This team withdrew from NEO League. Do not check them in.';
    case 'disqualified':
      return 'This team was disqualified. Do not check them in.';
    case 'not_participating':
      return 'This team did not reach 3 members by the close and is not taking part.';
    case 'forming':
      return 'This team never registered. Do not check them in.';
    default:
      return 'This person is not in a team. Do not check them in.';
  }
}

/** Typed codes may have spaces, dashes or lower case (same rule as the database). */
export function normaliseCheckinCode(code: string): string {
  return code.replace(/[^0-9a-z]/gi, '').toUpperCase();
}
