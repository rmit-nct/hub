import { Badge } from '@ncthub/ui/badge';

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
  return (
    <div
      className="flex flex-wrap items-center gap-2 text-sm"
      data-testid="registration-counter"
    >
      <span className="font-semibold tabular-nums">
        {status.registered} / {status.max_teams}
      </span>
      <span className="text-muted-foreground">teams registered</span>
      <Badge variant={status.state === 'open' ? 'default' : 'secondary'}>
        {STATE_LABELS[status.state] ?? status.state}
      </Badge>
    </div>
  );
}
