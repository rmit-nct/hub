import { Badge } from '@ncthub/ui/badge';
import { Input } from '@ncthub/ui/input';
import { ActionForm } from '@/shared/ui';
import { adminMatchingAction } from '../application/actions';

type Data = Awaited<
  ReturnType<typeof import('../application/queries').adminMatching>
>;

/** R2.match.preview: admins review, edit, publish or discard the draft. */
export function AdminMatching({ data }: { data: Data }) {
  const { run } = data;
  const groups = new Map<number, typeof data.proposals>();
  for (const p of data.proposals)
    groups.set(p.group_no, [...(groups.get(p.group_no) ?? []), p]);
  return (
    <div className="flex flex-col gap-4">
      <ActionForm
        action={adminMatchingAction}
        submitLabel={run ? 'Rebuild draft' : 'Build draft now'}
        variant="outline"
      >
        <input type="hidden" name="op" value="build" />
      </ActionForm>
      {run ? (
        <>
          <p className="text-sm">
            Run <Badge variant="secondary">{run.status}</Badge> · pool{' '}
            {(run.params as { pool?: number }).pool} · free slots{' '}
            {(run.params as { free_slots?: number }).free_slots}
          </p>
          {[...groups.entries()].map(([g, members]) => (
            <div key={g} className="rounded-md border p-3">
              <p className="mb-2 font-medium">Group {g}</p>
              <ul className="flex flex-col gap-2 text-sm">
                {members.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-end gap-2">
                    <span className="min-w-56">
                      {m.profile?.full_name} · {m.profile?.background} ·{' '}
                      {m.status}
                    </span>
                    {run.status === 'draft' ? (
                      <ActionForm
                        action={adminMatchingAction}
                        submitLabel="Move"
                        variant="outline"
                        className="flex items-end gap-2"
                      >
                        <input type="hidden" name="op" value="move" />
                        <input type="hidden" name="runId" value={run.id} />
                        <input type="hidden" name="userId" value={m.user_id} />
                        <Input
                          name="group"
                          type="number"
                          min={1}
                          placeholder="Group (empty = out)"
                          className="h-8 w-40"
                        />
                        <Input
                          name="reason"
                          placeholder="Reason"
                          required
                          className="h-8 w-40"
                        />
                      </ActionForm>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {'leftover' in data && data.leftover && data.leftover.length > 0 ? (
            <p className="text-sm">
              Left in the pool for admins:{' '}
              {data.leftover.map((p) => p?.full_name).join(', ')}
            </p>
          ) : null}
          {run.status === 'draft' ? (
            <div className="flex flex-wrap gap-3">
              <ActionForm
                action={adminMatchingAction}
                submitLabel="Publish"
                className="flex items-end gap-2"
              >
                <input type="hidden" name="op" value="publish" />
                <input type="hidden" name="runId" value={run.id} />
                <Input
                  name="reason"
                  placeholder="Reason"
                  required
                  className="h-8 w-48"
                />
              </ActionForm>
              <ActionForm
                action={adminMatchingAction}
                submitLabel="Discard"
                variant="outline"
                className="flex items-end gap-2"
              >
                <input type="hidden" name="op" value="discard" />
                <input type="hidden" name="runId" value={run.id} />
                <Input
                  name="reason"
                  placeholder="Reason"
                  required
                  className="h-8 w-48"
                />
              </ActionForm>
            </div>
          ) : null}
        </>
      ) : (
        <p className="text-muted-foreground text-sm">
          No matching run yet. The system builds the draft at 5 April 00:00.
        </p>
      )}
    </div>
  );
}
