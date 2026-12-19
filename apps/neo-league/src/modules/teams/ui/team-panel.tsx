import { cn } from '@ncthub/utils/format';
import type { ReactNode } from 'react';
import { ActionForm, CopyButton, Initials, Notice } from '@/shared/ui';
import {
  commitTeam,
  leaveTeam,
  regenerateCode,
  removeMember,
  transferCaptain,
} from '../application/actions';
import type { RosterEntry, Team } from '../application/queries';
import {
  autoRegisterNotice,
  canTransferCaptain,
  dissolveWarning,
  dropBelowThreeWarning,
  inviteLink,
  losesSlotIfSomeoneLeaves,
} from '../domain';
import { TeamStatusBadge } from './status-badge';

const BACKGROUND: Record<string, string> = {
  tech: 'Tech',
  business: 'Business',
  design: 'Design',
  other: 'Other',
};

interface Props {
  team: Team;
  roster: RosterEntry[];
  viewerId: string;
  origin: string;
  commitmentText: string;
  closesAtText: string;
  captainSinceText: string | null;
  registrationOpen: boolean;
  /** Extra sections from other modules (withdraw, Team Finder openness). */
  children?: ReactNode;
}

export function TeamPanel(p: Props) {
  const { team, roster } = p;
  const count = roster.length;
  const me = roster.find((r) => r.user_id === p.viewerId);
  const isCaptain = me?.member_role === 'captain';
  const captain = roster.find((r) => r.member_role === 'captain');
  const active = team.status === 'forming' || team.status === 'registered';
  const others = roster
    .filter((r) => r.user_id !== p.viewerId)
    .map((r) => r.full_name);
  const slotWarning = losesSlotIfSomeoneLeaves(team.status, count);

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-xl border bg-card shadow-sm">
        <div className="flex flex-col gap-1 border-b p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h2 className="font-bold text-2xl tracking-tight">{team.name}</h2>
            <TeamStatusBadge status={team.status} data-testid="team-status" />
            <span className="flex items-center gap-2 text-muted-foreground text-sm">
              <span aria-hidden className="flex gap-1">
                {[0, 1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className={cn(
                      'h-1.5 w-4 rounded-full',
                      i < count ? 'bg-primary' : 'bg-border'
                    )}
                  />
                ))}
              </span>
              {count} / 4 members
            </span>
          </div>
          {p.captainSinceText && captain ? (
            <p role="status" className="text-muted-foreground text-sm">
              {captain.full_name} became captain on {p.captainSinceText}.
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-5 p-5 sm:p-6">
          {active && count < 4 && p.registrationOpen ? (
            <div className="flex flex-col gap-3 rounded-lg bg-secondary p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-medium text-muted-foreground text-xs uppercase tracking-wide">
                  Invite code
                </p>
                <p
                  className="font-bold font-mono text-primary text-xl tracking-wider"
                  data-testid="invite-code"
                >
                  {team.invite_code}
                </p>
                <p className="mt-1 break-all text-muted-foreground text-xs">
                  {inviteLink(p.origin, team.invite_code)}
                </p>
              </div>
              <div className="flex flex-wrap items-start gap-2">
                <CopyButton
                  value={inviteLink(p.origin, team.invite_code)}
                  label="Copy link"
                />
                {isCaptain ? (
                  <ActionForm
                    action={regenerateCode}
                    submitLabel="Get a new code"
                    variant="outline"
                    size="sm"
                    className="flex flex-col gap-2"
                  />
                ) : null}
              </div>
            </div>
          ) : null}

          {team.status === 'forming' && count >= 3 ? (
            <Notice tone="warn" data-testid="auto-register-notice">
              {autoRegisterNotice(p.closesAtText)}
            </Notice>
          ) : null}

          <section id="roster" aria-label="Members">
            <h3 className="mb-2 font-semibold text-sm">Members</h3>
            <ul className="flex flex-col divide-y rounded-lg border">
              {roster.map((r) => (
                <li
                  key={r.user_id}
                  className="flex flex-wrap items-center gap-3 px-4 py-3"
                >
                  <Initials name={r.full_name} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-medium">
                      {r.full_name}
                      {r.member_role === 'captain' ? (
                        <span className="rounded-full bg-primary px-2 py-0.5 font-semibold text-[11px] text-primary-foreground">
                          Captain
                        </span>
                      ) : null}
                      {r.user_id === p.viewerId ? (
                        <span className="text-muted-foreground text-xs">
                          (you)
                        </span>
                      ) : null}
                    </p>
                    <p className="text-muted-foreground text-sm">
                      {r.university} · {BACKGROUND[r.background]}
                    </p>
                  </div>
                  {isCaptain && r.user_id !== p.viewerId && active ? (
                    <div className="flex w-full flex-wrap gap-2 pl-12 sm:w-auto sm:pl-0">
                      {canTransferCaptain(team.status, count) ? (
                        <ActionForm
                          action={transferCaptain}
                          submitLabel="Make captain"
                          variant="outline"
                          size="sm"
                          className="flex flex-col gap-1"
                          confirm={{
                            title: `Make ${r.full_name} captain?`,
                            body: 'They become captain immediately and you become a member. The team keeps its status, slot, commitment and invite code. They can hand it on again later.',
                            confirmLabel: `Make ${r.full_name} captain`,
                          }}
                        >
                          <input
                            type="hidden"
                            name="userId"
                            value={r.user_id}
                          />
                        </ActionForm>
                      ) : null}
                      {p.registrationOpen ? (
                        <ActionForm
                          action={removeMember}
                          submitLabel="Remove"
                          variant="ghost"
                          size="sm"
                          className="flex flex-col gap-1"
                          confirm={{
                            title: `Remove ${r.full_name}?`,
                            body: slotWarning
                              ? dropBelowThreeWarning()
                              : 'They will no longer be in the team and may join another team.',
                            confirmLabel: 'Remove',
                          }}
                        >
                          <input
                            type="hidden"
                            name="userId"
                            value={r.user_id}
                          />
                        </ActionForm>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </section>

      {isCaptain && team.status === 'forming' && p.registrationOpen ? (
        <section
          aria-label="Commit"
          className="flex flex-col gap-3 rounded-xl border bg-card p-5 shadow-sm sm:p-6"
        >
          <div>
            <h3 className="font-semibold">Register the team</h3>
            <p className="text-muted-foreground text-sm">
              Registering takes one of the team slots and commits your team to
              attend Hackathon Day.
            </p>
          </div>
          {count < 3 ? (
            <Notice>You need 3 or 4 members to register.</Notice>
          ) : (
            <ActionForm action={commitTeam} submitLabel="Register team">
              <label className="flex items-start gap-3 rounded-lg border bg-secondary/60 p-3 text-sm leading-relaxed">
                <input
                  type="checkbox"
                  name="commitment"
                  className="mt-0.5 size-4 shrink-0"
                />
                <span>{p.commitmentText}</span>
              </label>
            </ActionForm>
          )}
        </section>
      ) : null}

      {p.children}

      {p.registrationOpen && (active || team.status === 'withdrawn') ? (
        <section
          aria-label="Leave"
          className="flex flex-col gap-3 rounded-xl border border-destructive/25 bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
        >
          <div>
            <h3 className="font-semibold">
              {isCaptain ? 'Leave and dissolve' : 'Leave the team'}
            </h3>
            <p className="text-muted-foreground text-sm">
              {isCaptain
                ? 'As captain, leaving removes everyone from the team. Hand over captaincy first if the team should continue.'
                : 'You can join or create another team afterwards.'}
            </p>
          </div>
          <ActionForm
            action={leaveTeam}
            submitLabel={isCaptain ? 'Leave and dissolve team' : 'Leave team'}
            variant="destructive"
            className="flex shrink-0 flex-col gap-2"
            confirm={
              isCaptain
                ? {
                    title: 'Dissolve the team?',
                    body: dissolveWarning(others),
                    confirmLabel: 'Dissolve team',
                    alternative:
                      others.length > 0 &&
                      canTransferCaptain(team.status, count) ? (
                        <a
                          href="#roster"
                          className="h-auto whitespace-normal text-left text-sm underline"
                        >
                          Hand over captaincy instead (use “Make captain” next
                          to a member)
                        </a>
                      ) : undefined,
                  }
                : slotWarning
                  ? {
                      title: 'Leave and lose the slot?',
                      body: dropBelowThreeWarning(),
                      confirmLabel: 'Leave team',
                    }
                  : {
                      title: 'Leave the team?',
                      body: 'You can join or create another team afterwards.',
                      confirmLabel: 'Leave team',
                    }
            }
          >
            <input type="hidden" name="asCaptain" value={String(isCaptain)} />
          </ActionForm>
        </section>
      ) : null}
    </div>
  );
}
