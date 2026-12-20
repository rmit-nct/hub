import { formatEventClock } from '@/shared/clock';
import { checkinLink, formatCheckinCode } from '../domain';
import { QrCode } from './qr-code';

/**
 * R3.checkin.qr and R3.checkin.team-status: the member's own code to show at
 * the desk, and which teammates are checked in.
 */
export function CheckinCard({
  code,
  origin,
  members,
  checkins,
}: {
  code: string | null;
  origin: string;
  members: { user_id: string; full_name: string }[];
  checkins: { user_id: string; checked_in_at: string }[];
}) {
  const at = new Map(checkins.map((c) => [c.user_id, c.checked_in_at]));
  const teamIn = checkins.length > 0;
  return (
    <section
      aria-label="Hackathon Day check-in"
      className="flex flex-col gap-4 rounded-xl border bg-card p-5 shadow-sm sm:p-6"
    >
      <div>
        <h3 className="font-semibold">Hackathon Day check-in</h3>
        <p className="text-muted-foreground text-sm">
          {teamIn
            ? 'Your team is checked in and can submit open checkpoints.'
            : 'One member checking in at the desk checks in the whole team.'}
        </p>
      </div>
      {code ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border bg-background p-4 sm:flex-row sm:items-center sm:gap-6">
          <QrCode
            value={checkinLink(origin, code)}
            label="Your personal check-in QR code"
          />
          <div className="flex flex-col items-center gap-1 sm:items-start">
            <span className="text-muted-foreground text-xs uppercase tracking-wide">
              Your code
            </span>
            <span
              data-testid="checkin-code"
              className="font-mono font-semibold text-2xl tracking-widest"
            >
              {formatCheckinCode(code)}
            </span>
            <span className="text-center text-muted-foreground text-xs sm:text-left">
              Show this and your student card at the desk. It is yours only; do
              not share it.
            </span>
          </div>
        </div>
      ) : null}
      <ul className="flex flex-col divide-y rounded-lg border text-sm">
        {members.map((m) => {
          const time = at.get(m.user_id);
          return (
            <li
              key={m.user_id}
              className="flex items-center justify-between gap-3 px-3 py-2"
            >
              <span className="min-w-0 truncate">{m.full_name}</span>
              <span
                className={
                  time
                    ? 'rounded-full bg-[var(--nl-success-bg)] px-2 py-0.5 text-[var(--nl-success)] text-xs'
                    : 'rounded-full bg-secondary px-2 py-0.5 text-muted-foreground text-xs'
                }
              >
                {time ? `Checked in ${formatEventClock(time)}` : 'Not yet'}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
