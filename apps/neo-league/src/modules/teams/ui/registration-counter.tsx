import { cn } from '@ncthub/utils/format';

const STATE_LABELS: Record<string, string> = {
  open: 'Registration open',
  full: 'Registration full',
  closed: 'Registration closed',
  not_open: 'Registration not open yet',
};

/** R1.team.registration-status: count only, no team data. */
export function RegistrationCounter({
  status,
}: {
  status: { registered: number; max_teams: number; state: string } | null;
}) {
  if (!status) return null;
  const open = status.state === 'open';
  return (
    <div
      className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 rounded-full border bg-card py-1.5 pr-3 pl-4 text-sm"
      data-testid="registration-counter"
    >
      <span>
        <span className="font-bold tabular-nums">
          {status.registered} / {status.max_teams}
        </span>{' '}
        <span className="text-muted-foreground">teams registered</span>
      </span>
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-medium text-xs',
          open
            ? 'bg-[var(--nl-success-bg)] text-[var(--nl-success)]'
            : 'bg-secondary text-secondary-foreground'
        )}
      >
        <span
          aria-hidden
          className={cn(
            'size-1.5 rounded-full',
            open ? 'bg-[var(--nl-success)]' : 'bg-muted-foreground'
          )}
        />
        {STATE_LABELS[status.state] ?? status.state}
      </span>
    </div>
  );
}
