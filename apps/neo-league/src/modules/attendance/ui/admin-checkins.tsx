import { formatEventClock } from '@/shared/clock';
import { ActionForm } from '@/shared/ui';
import { undoCheckinAction } from '../application/actions';

interface Row {
  id: string;
  user_id: string;
  checked_in_at: string;
  nl_profiles: { full_name: string; student_id: string } | null;
  nl_teams: { name: string } | null;
}

/** R3.checkin.undo: recent check-ins, each with Undo (reason required). */
export function AdminCheckins({ rows }: { rows: Row[] }) {
  if (rows.length === 0) {
    return <p className="text-muted-foreground text-sm">No check-ins yet.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
      <table className="w-full text-left text-sm">
        <thead className="border-b bg-secondary/60 text-muted-foreground text-xs">
          <tr>
            <th className="px-3 py-2 font-medium">Time</th>
            <th className="px-3 py-2 font-medium">Person</th>
            <th className="px-3 py-2 font-medium">Team</th>
            <th className="px-3 py-2 font-medium">
              <span className="sr-only">Undo</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r) => (
            <tr key={r.id} className="align-middle">
              <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                {formatEventClock(r.checked_in_at)}
              </td>
              <td className="px-3 py-2">
                {r.nl_profiles?.full_name}
                <span className="block font-mono text-muted-foreground text-xs">
                  {r.nl_profiles?.student_id}
                </span>
              </td>
              <td className="px-3 py-2">{r.nl_teams?.name}</td>
              <td className="px-3 py-2 text-right">
                <ActionForm
                  action={undoCheckinAction}
                  submitLabel="Undo"
                  variant="outline"
                  size="sm"
                  reason={{
                    title: `Undo the check-in of ${r.nl_profiles?.full_name ?? 'this person'}?`,
                    body: 'If no teammate is left checked in, the team can no longer submit. Submissions already made stay.',
                    confirmLabel: 'Undo check-in',
                  }}
                >
                  <input type="hidden" name="userId" value={r.user_id} />
                </ActionForm>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
