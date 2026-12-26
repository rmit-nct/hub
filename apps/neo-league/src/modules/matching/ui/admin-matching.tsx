import { Input } from '@ncthub/ui/input';
import { ActionForm, Initials } from '@/shared/ui';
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
    <div className="flex flex-col gap-4 rounded-xl border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {run ? (
          <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <div className="flex gap-1.5">
              <dt className="text-muted-foreground">Run</dt>
              <dd className="font-semibold">{run.status}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt className="text-muted-foreground">Pool</dt>
              <dd className="font-semibold tabular-nums">
                {(run.params as { pool?: number }).pool}
              </dd>
            </div>
            <div className="flex gap-1.5">
              <dt className="text-muted-foreground">Free slots</dt>
              <dd className="font-semibold tabular-nums">
                {(run.params as { free_slots?: number }).free_slots}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="text-muted-foreground text-sm">
            No matching run yet. The system builds the draft at 5 April 00:00.
          </p>
        )}
        <ActionForm
          action={adminMatchingAction}
          submitLabel={run ? 'Rebuild draft' : 'Build draft now'}
          variant="outline"
          size="sm"
        >
          <input type="hidden" name="op" value="build" />
        </ActionForm>
      </div>
      {run ? (
        <>
          <div className="grid gap-3 md:grid-cols-2">
            {[...groups.entries()].map(([g, members]) => (
              <div key={g} className="rounded-lg border">
                <p className="border-b bg-secondary/60 px-3 py-2 font-semibold text-sm">
                  Group {g}
                </p>
                <ul className="flex flex-col divide-y text-sm">
                  {members.map((m) => (
                    <li
                      key={m.id}
                      className="flex flex-wrap items-center gap-2 px-3 py-2"
                    >
                      <Initials name={m.profile?.full_name ?? '?'} />
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">
                          {m.profile?.full_name}
                        </span>
                        <span className="block text-muted-foreground text-xs capitalize">
                          {m.profile?.background} · {m.status}
                        </span>
                      </span>
                      {run.status === 'draft' ? (
                        <MoveForm
                          runId={run.id}
                          userId={m.user_id}
                          name={m.profile?.full_name ?? 'this person'}
                          label="Move to group (empty = out of the draft)"
                        />
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          {'leftover' in data && data.leftover && data.leftover.length > 0 ? (
            <div
              className="rounded-lg border border-dashed"
              data-testid="match-leftover"
            >
              <p className="px-3 py-2 text-muted-foreground text-sm">
                Left in the pool for admins
              </p>
              <ul className="flex flex-col divide-y border-t text-sm">
                {data.leftover.map((p) => (
                  <li
                    key={p.user_id}
                    className="flex flex-wrap items-center gap-2 px-3 py-2"
                  >
                    <Initials name={p.full_name} />
                    <span className="min-w-0 flex-1">
                      <span className="font-medium">{p.full_name}</span>
                      <span className="block text-muted-foreground text-xs capitalize">
                        {p.background}
                      </span>
                    </span>
                    {run.status === 'draft' ? (
                      <MoveForm
                        runId={run.id}
                        userId={p.user_id}
                        name={p.full_name}
                        label="Add to group"
                        required
                      />
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {run.status === 'draft' ? (
            <div className="flex flex-wrap gap-2 border-t pt-4">
              <ActionForm
                action={adminMatchingAction}
                submitLabel="Publish"
                className="flex flex-col gap-2"
                reason={{
                  title: 'Publish this matching draft?',
                  body: 'Everyone in a group gets their proposal and can accept until the deadline.',
                  confirmLabel: 'Publish',
                }}
              >
                <input type="hidden" name="op" value="publish" />
                <input type="hidden" name="runId" value={run.id} />
              </ActionForm>
              <ActionForm
                action={adminMatchingAction}
                submitLabel="Discard"
                variant="ghost"
                className="flex flex-col gap-2"
                reason={{
                  title: 'Discard this draft?',
                  confirmLabel: 'Discard',
                }}
              >
                <input type="hidden" name="op" value="discard" />
                <input type="hidden" name="runId" value={run.id} />
              </ActionForm>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

/** Puts one person in a group of the draft, or out of it (R2.match.preview). */
function MoveForm({
  runId,
  userId,
  name,
  label,
  required = false,
}: {
  runId: string;
  userId: string;
  name: string;
  label: string;
  required?: boolean;
}) {
  return (
    <ActionForm
      action={adminMatchingAction}
      submitLabel="Move"
      variant="outline"
      size="sm"
      className="flex items-center gap-2"
      reason={{ title: `Move ${name}?`, confirmLabel: 'Move' }}
    >
      <input type="hidden" name="op" value="move" />
      <input type="hidden" name="runId" value={runId} />
      <input type="hidden" name="userId" value={userId} />
      <Input
        name="group"
        type="number"
        min={1}
        placeholder="Group"
        required={required}
        aria-label={label}
        className="h-8 w-24"
      />
    </ActionForm>
  );
}
