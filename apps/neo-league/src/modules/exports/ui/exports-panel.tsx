import { formatEventTime } from '@/shared/clock';
import { EXPORTS } from '../domain';

/** R8.export.csv + R8.export.snapshots: downloads for admins. */
export function ExportsPanel({
  snapshots,
}: {
  snapshots: { id: number; label: string; taken_at: string }[];
}) {
  return (
    <div className="flex flex-col gap-8">
      <ul className="grid gap-3 sm:grid-cols-2">
        {EXPORTS.map((e) => (
          <li
            key={e.kind}
            className="flex items-center justify-between gap-3 rounded-xl border bg-card p-4 shadow-sm"
          >
            <span className="min-w-0">
              <span className="block font-medium">{e.label}</span>
              <span className="block text-muted-foreground text-xs">
                {e.hint}
              </span>
            </span>
            <a
              href={`/admin/exports/${e.kind}`}
              download
              className="shrink-0 rounded-md border px-3 py-1.5 text-sm hover:bg-secondary"
              data-testid={`export-${e.kind}`}
            >
              Download CSV
            </a>
          </li>
        ))}
      </ul>
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold text-xl tracking-tight">Snapshots</h2>
        <p className="text-muted-foreground text-sm">
          Saved automatically within a minute of each checkpoint closing on
          Hackathon Day, and when the results are locked.
        </p>
        {snapshots.length === 0 ? (
          <p className="text-muted-foreground text-sm">No snapshots yet.</p>
        ) : (
          <ul
            className="flex flex-col divide-y rounded-xl border bg-card shadow-sm"
            data-testid="snapshots"
          >
            {snapshots.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm"
              >
                <span className="font-medium">{s.label}</span>
                <span className="text-muted-foreground">
                  {formatEventTime(s.taken_at)}
                </span>
                <span className="flex flex-wrap gap-2">
                  {EXPORTS.map((e) => (
                    <a
                      key={e.kind}
                      href={`/admin/exports/snapshots/${s.id}/${e.kind}`}
                      download
                      className="underline"
                    >
                      {e.label}
                    </a>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
