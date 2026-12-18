import { Badge } from '@ncthub/ui/badge';
import { Input } from '@ncthub/ui/input';
import type { ReactNode } from 'react';
import { ActionForm } from '@/shared/ui';
import {
  adminAddMember,
  adminRemoveMember,
  adminSetCaptain,
} from '../application/actions';
import type { AdminTeamRow, Team } from '../application/queries';
import { TEAM_STATUS_LABELS } from '../domain';

interface Props {
  rows: AdminTeamRow[];
  people: { user_id: string; full_name: string }[];
  renderExtra?: (team: Team) => ReactNode;
}

/** R1.team.admin-edit-after-lock: every change needs a reason (audit log). */
export function AdminTeamsTable({ rows, people, renderExtra }: Props) {
  return (
    <div className="flex flex-col gap-3">
      {rows.map(({ team, members }) => (
        <details key={team.id} className="rounded-md border p-3">
          <summary className="flex cursor-pointer flex-wrap items-center gap-2">
            <span className="font-medium">{team.name}</span>
            <Badge variant="secondary">{TEAM_STATUS_LABELS[team.status]}</Badge>
            <span className="text-muted-foreground text-sm">
              {members.length} members
            </span>
            {team.registered_via ? (
              <span className="text-muted-foreground text-xs">
                via {team.registered_via}
              </span>
            ) : null}
          </summary>
          <ul className="mt-3 flex flex-col gap-2">
            {members.map((m) => (
              <li
                key={m.user_id}
                className="flex flex-wrap items-end gap-2 text-sm"
              >
                <span className="min-w-40">
                  {m.full_name} {m.member_role === 'captain' ? '(captain)' : ''}
                </span>
                {m.member_role === 'member' ? (
                  <>
                    <ActionForm
                      action={adminSetCaptain}
                      submitLabel="Make captain"
                      variant="outline"
                      className="flex items-end gap-2"
                    >
                      <input type="hidden" name="teamId" value={team.id} />
                      <input type="hidden" name="userId" value={m.user_id} />
                      <Input
                        name="reason"
                        placeholder="Reason"
                        required
                        className="h-8 w-48"
                      />
                    </ActionForm>
                    <ActionForm
                      action={adminRemoveMember}
                      submitLabel="Remove"
                      variant="outline"
                      className="flex items-end gap-2"
                    >
                      <input type="hidden" name="teamId" value={team.id} />
                      <input type="hidden" name="userId" value={m.user_id} />
                      <Input
                        name="reason"
                        placeholder="Reason"
                        required
                        className="h-8 w-48"
                      />
                    </ActionForm>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
          {members.length < 4 ? (
            <ActionForm
              action={adminAddMember}
              submitLabel="Add member"
              variant="outline"
              className="mt-3 flex flex-wrap items-end gap-2"
            >
              <input type="hidden" name="teamId" value={team.id} />
              <select
                name="userId"
                className="h-8 rounded-md border bg-background px-2 text-sm"
                aria-label="Person"
              >
                {people.map((p) => (
                  <option key={p.user_id} value={p.user_id}>
                    {p.full_name}
                  </option>
                ))}
              </select>
              <Input
                name="reason"
                placeholder="Reason"
                required
                className="h-8 w-48"
              />
            </ActionForm>
          ) : null}
          {renderExtra ? <div className="mt-3">{renderExtra(team)}</div> : null}
        </details>
      ))}
    </div>
  );
}
