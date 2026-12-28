import { Input } from '@ncthub/ui/input';
import { ActionForm } from '@/shared/ui';
import { overrideAction, speedAction } from '../application/actions';

/** R6.score.revoke + R6.score.override for one submission (admin). */
export function ScoreActions({
  submissionId,
  teamName,
  maxScore,
  speedRevoked,
  hasSpeed,
}: {
  submissionId: string;
  teamName: string;
  maxScore: number;
  speedRevoked: boolean;
  hasSpeed: boolean;
}) {
  return (
    <>
      {speedRevoked || hasSpeed ? (
        <ActionForm
          key={speedRevoked ? 'restore' : 'revoke'}
          action={speedAction}
          submitLabel={speedRevoked ? 'Restore Speed' : 'Revoke Speed'}
          variant={speedRevoked ? 'outline' : 'destructive'}
          size="sm"
          reason={{
            title: speedRevoked
              ? `Restore ${teamName}'s Speed Points?`
              : `Revoke ${teamName}'s Speed Points?`,
            body: speedRevoked
              ? 'The submission gets its Speed Points back.'
              : 'The submission keeps its place with 0 points; the points are not passed on to the next team.',
            confirmLabel: speedRevoked ? 'Restore' : 'Revoke',
          }}
        >
          <input type="hidden" name="submissionId" value={submissionId} />
          <input
            type="hidden"
            name="op"
            value={speedRevoked ? 'restore' : 'revoke'}
          />
        </ActionForm>
      ) : null}
      <ActionForm
        action={overrideAction}
        submitLabel="Set score"
        variant="outline"
        size="sm"
        className="flex flex-wrap items-center gap-2"
        reason={{
          title: `Override ${teamName}'s score?`,
          body: "The new value replaces the judge's score everywhere and is marked adjusted. Leave the box empty to remove an override.",
          confirmLabel: 'Save',
        }}
      >
        <input type="hidden" name="submissionId" value={submissionId} />
        <input type="hidden" name="maxScore" value={maxScore} />
        <Input
          name="total"
          inputMode="decimal"
          placeholder={`0–${maxScore}`}
          className="h-8 w-20"
          aria-label={`New score for ${teamName}`}
        />
      </ActionForm>
    </>
  );
}
