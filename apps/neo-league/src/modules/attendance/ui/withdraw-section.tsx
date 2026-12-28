import { Input } from '@ncthub/ui/input';
import { Label } from '@ncthub/ui/label';
import { ActionForm, Notice } from '@/shared/ui';
import { withdrawTeam } from '../application/actions';
import { DETERRENT_NOTICE, withdrawConfirmText } from '../domain';

/** For members of a registered team: the notice; for its captain also Withdraw. */
export function WithdrawSection({
  isCaptain,
  deadlineText,
}: {
  isCaptain: boolean;
  deadlineText: string;
}) {
  return (
    <section
      aria-label="Attendance"
      className="flex flex-col gap-4 rounded-xl border bg-card p-5 shadow-sm sm:p-6"
    >
      <div>
        <h3 className="font-semibold">Attendance</h3>
        <p className="text-muted-foreground text-sm">
          Your team is confirmed for Hackathon Day.
        </p>
      </div>
      <Notice tone="warn" data-testid="deterrent-notice">
        {DETERRENT_NOTICE}
      </Notice>
      {isCaptain ? (
        <ActionForm
          action={withdrawTeam}
          submitLabel="Withdraw team"
          variant="destructive"
          confirm={{
            title: 'Withdraw your team?',
            body: withdrawConfirmText(deadlineText),
            confirmLabel: 'Withdraw team',
          }}
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="withdraw-reason">
              Reason for withdrawing (optional)
            </Label>
            <Input id="withdraw-reason" name="reason" className="max-w-md" />
            <p className="text-muted-foreground text-xs">
              You can withdraw until {deadlineText}.
            </p>
          </div>
        </ActionForm>
      ) : null}
    </section>
  );
}
