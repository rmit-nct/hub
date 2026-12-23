import Link from 'next/link';
import { formatEventClock } from '@/shared/clock';
import type { QueueFilter } from '../domain';

interface Row {
  submission_id: string;
  checkpoint_key: string;
  checkpoint_title: string;
  team_name: string;
  submitted_at: string;
  scored: boolean;
  total: number | null;
  judging_closed: boolean;
  scored_by_other: boolean;
}

const FILTERS: { value: QueueFilter; label: string }[] = [
  { value: 'to-score', label: 'To score' },
  { value: 'scored', label: 'Scored' },
  { value: 'all', label: 'All' },
];

/**
 * R5.judge.queue: only the judge's own submissions of closed checkpoints,
 * by checkpoint; team name and time, never member names.
 */
export function JudgeQueue({
  rows,
  filter,
}: {
  rows: Row[];
  filter: QueueFilter;
}) {
  const shown = rows.filter((r) =>
    filter === 'all' ? true : filter === 'scored' ? r.scored : !r.scored
  );
  const groups = [...new Set(shown.map((r) => r.checkpoint_key))];
  return (
    <div className="flex flex-col gap-5">
      <nav aria-label="Filter" className="flex gap-2">
        {FILTERS.map((f) => {
          const count = rows.filter((r) =>
            f.value === 'all'
              ? true
              : f.value === 'scored'
                ? r.scored
                : !r.scored
          ).length;
          return (
            <Link
              key={f.value}
              href={`/judge?show=${f.value}`}
              aria-current={f.value === filter ? 'page' : undefined}
              className={
                f.value === filter
                  ? 'rounded-full bg-primary px-3 py-1.5 text-primary-foreground text-sm'
                  : 'rounded-full border px-3 py-1.5 text-sm'
              }
            >
              {f.label} ({count})
            </Link>
          );
        })}
      </nav>
      {shown.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          {rows.length === 0
            ? 'Nothing yet. Submissions appear here as soon as their checkpoint closes.'
            : 'Nothing in this list.'}
        </p>
      ) : null}
      {groups.map((key) => (
        <section key={key} className="flex flex-col gap-2">
          <h2 className="font-semibold">
            {key.toUpperCase()} ·{' '}
            {shown.find((r) => r.checkpoint_key === key)?.checkpoint_title}
          </h2>
          <ul className="flex flex-col divide-y rounded-xl border bg-card shadow-sm">
            {shown
              .filter((r) => r.checkpoint_key === key)
              .map((r) => (
                <li key={r.submission_id}>
                  <Link
                    href={`/judge/${r.submission_id}`}
                    className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 hover:bg-secondary/50"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">
                        {r.team_name}
                      </span>
                      <span className="text-muted-foreground text-xs tabular-nums">
                        Submitted {formatEventClock(r.submitted_at)}
                      </span>
                    </span>
                    <span
                      className={
                        r.scored
                          ? 'shrink-0 rounded-full bg-[var(--nl-success-bg)] px-2 py-0.5 text-[var(--nl-success)] text-xs'
                          : 'shrink-0 rounded-full bg-[var(--nl-warn-bg)] px-2 py-0.5 text-[var(--nl-warn)] text-xs'
                      }
                    >
                      {r.scored_by_other
                        ? 'Scored by the previous judge'
                        : r.scored
                          ? `Scored ${r.total}`
                          : 'To score'}
                    </span>
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
