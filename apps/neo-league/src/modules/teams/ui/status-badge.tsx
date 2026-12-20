import { cn } from '@ncthub/utils/format';
import type { TeamStatus } from '../domain';
import { TEAM_STATUS_LABELS } from '../domain';

const TONE: Record<TeamStatus, string> = {
  forming: 'bg-[var(--nl-warn-bg)] text-[var(--nl-warn)]',
  registered: 'bg-[var(--nl-success-bg)] text-[var(--nl-success)]',
  withdrawn: 'bg-secondary text-muted-foreground',
  not_participating: 'bg-secondary text-muted-foreground',
  disqualified: 'bg-destructive/10 text-destructive',
  no_show: 'bg-destructive/10 text-destructive',
};

export function TeamStatusBadge({
  status,
  ...rest
}: {
  status: TeamStatus;
  'data-testid'?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 font-semibold text-xs',
        TONE[status]
      )}
      {...rest}
    >
      {TEAM_STATUS_LABELS[status]}
    </span>
  );
}
