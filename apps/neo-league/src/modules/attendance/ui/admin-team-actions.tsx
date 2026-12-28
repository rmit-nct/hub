import { ActionForm } from '@/shared/ui';
import { adminTeamAction } from '../application/actions';

/** Admin withdraw / reinstate / disqualify, each with a required reason. */
export function AdminTeamActions({
  teamId,
  status,
}: {
  teamId: string;
  status: string;
}) {
  const ops: { op: string; label: string; destructive?: boolean }[] = [];
  if (status === 'registered') ops.push({ op: 'withdraw', label: 'Withdraw' });
  // R8.admin.no-show: refused by the database until the day has ended.
  if (status === 'registered')
    ops.push({ op: 'no_show', label: 'Mark no-show' });
  if (status === 'withdrawn') ops.push({ op: 'reinstate', label: 'Reinstate' });
  // A no-show is final: it keeps its place on the locked board (D31).
  if (status !== 'disqualified' && status !== 'no_show')
    ops.push({ op: 'disqualify', label: 'Disqualify', destructive: true });
  return (
    <div className="flex flex-wrap items-center gap-2 border-t pt-4">
      <span className="mr-1 text-muted-foreground text-xs">Team status</span>
      {ops.map(({ op, label, destructive }) => (
        <ActionForm
          key={op}
          action={adminTeamAction}
          submitLabel={label}
          variant={destructive ? 'destructive' : 'outline'}
          size="sm"
          className="flex flex-col gap-1"
          reason={{ title: `${label} this team?`, confirmLabel: label }}
        >
          <input type="hidden" name="teamId" value={teamId} />
          <input type="hidden" name="op" value={op} />
        </ActionForm>
      ))}
    </div>
  );
}
