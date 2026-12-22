import { formatEventTime } from '@/shared/clock';
import { ActionForm } from '@/shared/ui';
import { retryEmailsAction } from '../application/actions';
import type { FailedEmail } from '../application/queries';
import { emailLabel } from '../domain';

/** R9.notify.outbox: emails that could not be sent, with a retry. */
export function FailedEmails({ rows }: { rows: FailedEmail[] }) {
  if (rows.length === 0) {
    return (
      <p className="rounded-xl border bg-card p-5 text-muted-foreground text-sm shadow-sm">
        No failed emails.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card p-5 shadow-sm">
      <ul className="flex flex-col divide-y text-sm">
        {rows.map((e) => (
          <li key={e.id} className="flex flex-col gap-0.5 py-2">
            <span className="flex flex-wrap justify-between gap-2">
              <span className="min-w-0 break-all font-medium">
                {e.to_email}
              </span>
              <span className="text-muted-foreground text-xs tabular-nums">
                {formatEventTime(e.created_at)} ·{' '}
                {e.attempts === 1 ? '1 try' : `${e.attempts} tries`}
              </span>
            </span>
            <span className="text-muted-foreground text-xs">
              {emailLabel(e.template)}: {e.error}
            </span>
          </li>
        ))}
      </ul>
      <ActionForm
        action={retryEmailsAction}
        submitLabel={`Retry ${rows.length} emails`}
        variant="outline"
      />
    </div>
  );
}
