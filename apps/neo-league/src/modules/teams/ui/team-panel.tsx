import { Badge } from '@ncthub/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@ncthub/ui/card';
import type { ReactNode } from 'react';
import { ActionForm } from '@/shared/ui';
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
  TEAM_STATUS_LABELS,
} from '../domain';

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
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-2xl">{team.name}</CardTitle>
            <Badge data-testid="team-status">
              {TEAM_STATUS_LABELS[team.status]}
            </Badge>
            <span className="text-muted-foreground text-sm">
              {count} / 4 members
            </span>
          </div>
          {p.captainSinceText && captain ? (
            <CardDescription role="status">
              {captain.full_name} became captain on {p.captainSinceText}.
            </CardDescription>
          ) : null}
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {active && count < 4 && p.registrationOpen ? (
            <div className="rounded-md border p-3 text-sm">
              <p>
                Invite code:{' '}
                <strong
                  className="font-mono text-base"
                  data-testid="invite-code"
                >
                  {team.invite_code}
                </strong>
              </p>
              <p className="break-all text-muted-foreground">
                Link: {inviteLink(p.origin, team.invite_code)}
              </p>
              {isCaptain ? (
                <ActionForm
                  action={regenerateCode}
                  submitLabel="Get a new code"
                  variant="outline"
                  className="mt-2 flex flex-col gap-2"
                />
              ) : null}
            </div>
          ) : null}

          {team.status === 'forming' && count >= 3 ? (
            <p
              className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm"
              data-testid="auto-register-notice"
            >
              {autoRegisterNotice(p.closesAtText)}
            </p>
          ) : null}

          <section id="roster" aria-label="Members">
            <h3 className="mb-2 font-semibold">Members</h3>
            <ul className="flex flex-col divide-y rounded-md border">
              {roster.map((r) => (
                <li
                  key={r.user_id}
                  className="flex flex-wrap items-center gap-3 p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {r.full_name}{' '}
                      {r.member_role === 'captain' ? (
                        <Badge variant="secondary">Captain</Badge>
                      ) : null}
                    </p>
                    <p className="text-muted-foreground text-sm">
                      {r.university} · {BACKGROUND[r.background]}
                    </p>
                  </div>
                  {isCaptain && r.user_id !== p.viewerId && active ? (
                    <div className="flex flex-wrap gap-2">
                      {canTransferCaptain(team.status, count) ? (
                        <ActionForm
                          action={transferCaptain}
                          submitLabel="Make captain"
                          variant="outline"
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
                          variant="outline"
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

          {isCaptain && team.status === 'forming' && p.registrationOpen ? (
            <section aria-label="Commit" className="rounded-md border p-3">
              <h3 className="mb-2 font-semibold">Register the team</h3>
              {count < 3 ? (
                <p className="text-muted-foreground text-sm">
                  You need 3 or 4 members to register.
                </p>
              ) : (
                <ActionForm action={commitTeam} submitLabel="Register team">
                  <label className="flex items-start gap-2 text-sm">
                    <input type="checkbox" name="commitment" className="mt-1" />
                    <span>{p.commitmentText}</span>
                  </label>
                </ActionForm>
              )}
            </section>
          ) : null}

          {p.children}

          {p.registrationOpen && (active || team.status === 'withdrawn') ? (
            <ActionForm
              action={leaveTeam}
              submitLabel={isCaptain ? 'Leave and dissolve team' : 'Leave team'}
              variant="destructive"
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
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
