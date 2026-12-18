import { Input } from '@ncthub/ui/input';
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
  const ops: { op: string; label: string }[] = [];
  if (status === 'registered') ops.push({ op: 'withdraw', label: 'Withdraw' });
  if (status === 'withdrawn') ops.push({ op: 'reinstate', label: 'Reinstate' });
  if (status !== 'disqualified')
    ops.push({ op: 'disqualify', label: 'Disqualify' });
  return (
    <div className="flex flex-wrap gap-3">
      {ops.map(({ op, label }) => (
        <ActionForm
          key={op}
          action={adminTeamAction}
          submitLabel={label}
          variant="outline"
          className="flex items-end gap-2"
        >
          <input type="hidden" name="teamId" value={teamId} />
          <input type="hidden" name="op" value={op} />
          <Input
            name="reason"
            placeholder={`Reason to ${label.toLowerCase()}`}
            required
            className="h-8 w-56"
          />
        </ActionForm>
      ))}
    </div>
  );
}
