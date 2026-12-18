import { Input } from '@ncthub/ui/input';
import { Label } from '@ncthub/ui/label';
import { ActionForm } from '@/shared/ui';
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
      className="flex flex-col gap-3 rounded-md border p-3"
    >
      <p className="text-sm" data-testid="deterrent-notice">
        {DETERRENT_NOTICE}
      </p>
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
          <Label htmlFor="withdraw-reason">Reason (optional)</Label>
          <Input id="withdraw-reason" name="reason" />
          <p className="text-muted-foreground text-xs">
            You can withdraw until {deadlineText}.
          </p>
        </ActionForm>
      ) : null}
    </section>
  );
}
