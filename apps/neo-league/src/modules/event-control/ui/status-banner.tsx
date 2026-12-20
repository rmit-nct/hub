import { formatEventClock } from '@/shared/clock';
import { getEventStatus } from '../application/queries';
import { CHECKPOINT_LABELS } from '../domain';
import { Countdown } from './countdown';

/**
 * R4.control.status-banner: on Hackathon Day, the open checkpoint and the
 * time left, or the next opening; nothing before or after the day.
 */
export async function StatusBanner() {
  const status = await getEventStatus();
  if (!status?.day_active) return null;
  const { open, next, server_now } = status;
  return (
    <div
      role="status"
      data-testid="status-banner"
      className="border-b bg-primary text-primary-foreground"
    >
      <div className="mx-auto flex max-w-5xl flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-2 text-sm">
        <span className="font-semibold">Hackathon Day</span>
        {open ? (
          <span>
            {CHECKPOINT_LABELS[open.key]} {open.title} is open until{' '}
            {formatEventClock(open.closes_at)} ·{' '}
            <Countdown targetIso={open.closes_at} serverNowIso={server_now} />{' '}
            left
          </span>
        ) : next ? (
          <span>
            {CHECKPOINT_LABELS[next.key]} {next.title} opens at{' '}
            {formatEventClock(next.opens_at)} · in{' '}
            <Countdown targetIso={next.opens_at} serverNowIso={server_now} />
          </span>
        ) : (
          <span>All checkpoints are closed for submissions.</span>
        )}
      </div>
    </div>
  );
}
