import { Button } from '@ncthub/ui/button';
import { Input } from '@ncthub/ui/input';
import { Label } from '@ncthub/ui/label';
import { formatEventClock } from '@/shared/clock';
import { ActionForm, Notice } from '@/shared/ui';
import { checkInAction } from '../application/actions';
import type { CheckinLookup } from '../application/queries';
import { checkinRefusal, formatCheckinCode } from '../domain';

/** Type a code when the camera cannot read the QR (R3.checkin.scan). */
export function CodeEntryForm({ code }: { code: string }) {
  return (
    <form
      action="/checkin"
      method="get"
      className="flex flex-wrap items-end gap-2"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Label htmlFor="checkin-code-input">Code</Label>
        <Input
          id="checkin-code-input"
          name="code"
          defaultValue={code}
          placeholder="ABCD-EFGH"
          autoCapitalize="characters"
          autoComplete="off"
          className="font-mono uppercase tracking-widest"
        />
      </div>
      <Button type="submit" variant="outline">
        Look up
      </Button>
    </form>
  );
}

/** R3.checkin.scan: who the code belongs to, and Check in or the reason not to. */
export function ScanResult({
  code,
  person,
}: {
  code: string;
  person: CheckinLookup;
}) {
  const refusal = checkinRefusal(person.team_status);
  return (
    <section
      aria-label="Scanned person"
      data-testid="scan-result"
      className="flex flex-col gap-4 rounded-xl border bg-card p-5 shadow-sm"
    >
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        <dt className="text-muted-foreground">Name</dt>
        <dd className="font-semibold text-lg leading-tight">
          {person.full_name}
        </dd>
        <dt className="text-muted-foreground">University</dt>
        <dd>{person.university}</dd>
        <dt className="text-muted-foreground">Student ID</dt>
        <dd className="font-mono">{person.student_id}</dd>
        <dt className="text-muted-foreground">Team</dt>
        <dd>
          {person.team_name ?? '—'}
          {person.team_status ? (
            <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 text-xs capitalize">
              {person.team_status.replace('_', ' ')}
            </span>
          ) : null}
        </dd>
        <dt className="text-muted-foreground">Code</dt>
        <dd className="font-mono">{formatCheckinCode(code)}</dd>
      </dl>
      <p className="text-muted-foreground text-xs">
        Compare the name and student ID with the student card.
      </p>
      {person.checked_in_at ? (
        <Notice tone="success" title="Already checked in">
          At {formatEventClock(person.checked_in_at)} by{' '}
          {person.checked_in_by_email ?? 'staff'}. Nothing to do.
        </Notice>
      ) : refusal ? (
        <Notice tone="danger" role="alert" title="Do not check in">
          {refusal}
        </Notice>
      ) : (
        <ActionForm action={checkInAction} submitLabel="Check in">
          <input type="hidden" name="code" value={code} />
        </ActionForm>
      )}
    </section>
  );
}

export function CheckinCounts({
  teams,
  people,
  registered,
}: {
  teams: number;
  people: number;
  registered: number;
}) {
  return (
    <p className="text-sm tabular-nums" data-testid="checkin-counts">
      <span className="font-semibold">{teams}</span> of {registered} teams and{' '}
      <span className="font-semibold">{people}</span> people checked in
    </p>
  );
}
