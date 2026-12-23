import { z } from 'zod';

export type TeamStatus =
  | 'forming'
  | 'registered'
  | 'withdrawn'
  | 'disqualified'
  | 'not_participating'
  | 'no_show';

export const TEAM_STATUS_LABELS: Record<TeamStatus, string> = {
  forming: 'Forming',
  registered: 'Registered',
  withdrawn: 'Withdrawn',
  disqualified: 'Disqualified',
  not_participating: 'Not participating',
  no_show: 'No-show',
};

export const teamNameSchema = z
  .string()
  .transform((s) => s.trim().replace(/\s+/g, ' '))
  .pipe(
    z.string().min(3, 'Use 3–40 characters.').max(40, 'Use 3–40 characters.')
  );

export const inviteCodeSchema = z
  .string()
  .transform((s) => s.trim().toUpperCase())
  .pipe(
    z
      .string()
      .regex(
        /^NEO-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$/,
        'Codes look like NEO-7KQ2M9XH.'
      )
  );

export function inviteLink(origin: string, code: string): string {
  return `${origin}/join/${encodeURIComponent(code)}`;
}

/** R1.team.drop-below-3: leaving or removing makes a registered team of 3 lose its slot. */
export function losesSlotIfSomeoneLeaves(
  status: TeamStatus,
  memberCount: number
): boolean {
  return status === 'registered' && memberCount === 3;
}

export function dropBelowThreeWarning(): string {
  return 'Your team will drop to 2 members, lose its registration slot and go back to forming. It must reach 3 members and commit again, and the slot may be taken by another team.';
}

/** R1.team.captain-leaves-dissolves */
export function dissolveWarning(otherMembers: string[]): string {
  if (otherMembers.length === 0) {
    return 'You are the only member. Leaving deletes the team.';
  }
  return `Leaving as captain dissolves the whole team. ${otherMembers.join(', ')} will be removed and become teamless. If the team is registered, its slot is freed. Every member will be emailed.`;
}

/** R1.team.auto-register-notice: shown to forming teams of 3–4. */
export function autoRegisterNotice(closesAt: string): string {
  return `If your team still has 3–4 members when registration closes (${closesAt}) and a slot is left, it will be registered automatically. Being registered commits your team to attend Hackathon Day on 17 April 2027 and to withdraw on the platform by 12 April if you cannot. Commit now to secure a slot.`;
}

/** Captaincy hand-over is allowed until 12 April for forming/registered teams. */
export function canTransferCaptain(
  status: TeamStatus,
  memberCount: number
): boolean {
  return (status === 'forming' || status === 'registered') && memberCount >= 2;
}
