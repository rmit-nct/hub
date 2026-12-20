import { ChevronRight } from '@ncthub/ui/icons';
import type { ReactNode } from 'react';
import { ActionForm, Initials } from '@/shared/ui';
import {
  adminAddMember,
  adminRemoveMember,
  adminSetCaptain,
} from '../application/actions';
import type { AdminTeamRow, Team } from '../application/queries';
import { TeamStatusBadge } from './status-badge';

interface Props {
  rows: AdminTeamRow[];
  people: { user_id: string; full_name: string }[];
  renderExtra?: (team: Team) => ReactNode;
}

const VIA: Record<string, string> = {
  commit: 'captain commit',
  auto_at_close: 'auto at close',
  matching: 'matching',
};

/** R1.team.admin-edit-after-lock: every change needs a reason (audit log). */
export function AdminTeamsTable({ rows, people, renderExtra }: Props) {
  if (rows.length === 0)
    return (
      <p className="rounded-xl border border-dashed p-5 text-muted-foreground text-sm">
        No teams yet.
      </p>
    );
  return (
    <div className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card shadow-sm">
      {rows.map(({ team, members }) => (
        <details key={team.id} className="group">
          <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 hover:bg-muted/60 [&::-webkit-details-marker]:hidden">
            <ChevronRight
              aria-hidden
              className="size-4 text-muted-foreground transition-transform group-open:rotate-90"
            />
            <span className="font-semibold">{team.name}</span>
            <TeamStatusBadge status={team.status} />
            <span className="text-muted-foreground text-sm tabular-nums">
              {members.length} / 4 members
            </span>
            {team.registered_via ? (
              <span className="text-muted-foreground text-xs">
                via {VIA[team.registered_via] ?? team.registered_via}
              </span>
            ) : null}
          </summary>
          <div className="flex flex-col gap-4 border-t bg-background/60 px-4 py-4 sm:pl-11">
            <ul className="flex flex-col divide-y rounded-lg border bg-card">
              {members.map((m) => (
                <li
                  key={m.user_id}
                  className="flex flex-wrap items-center gap-3 px-3 py-2.5 text-sm"
                >
                  <Initials name={m.full_name} />
                  <span className="min-w-0 flex-1 font-medium">
                    {m.full_name}
                    {m.member_role === 'captain' ? (
                      <span className="ml-2 rounded-full bg-primary px-2 py-0.5 font-semibold text-[11px] text-primary-foreground">
                        Captain
                      </span>
                    ) : null}
                  </span>
                  {m.member_role === 'member' ? (
                    <div className="flex w-full gap-2 pl-12 sm:w-auto sm:pl-0">
                      <ActionForm
                        action={adminSetCaptain}
                        submitLabel="Make captain"
                        variant="outline"
                        size="sm"
                        className="flex flex-col gap-1"
                        reason={{
                          title: `Make ${m.full_name} captain of ${team.name}?`,
                          confirmLabel: 'Make captain',
                        }}
                      >
                        <input type="hidden" name="teamId" value={team.id} />
                        <input type="hidden" name="userId" value={m.user_id} />
                      </ActionForm>
                      <ActionForm
                        action={adminRemoveMember}
                        submitLabel="Remove"
                        variant="ghost"
                        size="sm"
                        className="flex flex-col gap-1"
                        reason={{
                          title: `Remove ${m.full_name} from ${team.name}?`,
                          confirmLabel: 'Remove',
                        }}
                      >
                        <input type="hidden" name="teamId" value={team.id} />
                        <input type="hidden" name="userId" value={m.user_id} />
                      </ActionForm>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
            {members.length < 4 ? (
              <ActionForm
                action={adminAddMember}
                submitLabel="Add member"
                variant="outline"
                size="sm"
                className="flex flex-wrap items-center gap-2"
                reason={{
                  title: `Add a member to ${team.name}?`,
                  confirmLabel: 'Add member',
                }}
              >
                <input type="hidden" name="teamId" value={team.id} />
                <select
                  name="userId"
                  className="h-8 min-w-48 rounded-md border border-input bg-card px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  aria-label="Person to add"
                >
                  {people.map((p) => (
                    <option key={p.user_id} value={p.user_id}>
                      {p.full_name}
                    </option>
                  ))}
                </select>
              </ActionForm>
            ) : null}
            {renderExtra ? renderExtra(team) : null}
          </div>
        </details>
      ))}
    </div>
  );
}
