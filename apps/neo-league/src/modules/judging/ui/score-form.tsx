'use client';

import { Checkbox } from '@ncthub/ui/checkbox';
import { Label } from '@ncthub/ui/label';
import { Textarea } from '@ncthub/ui/textarea';
import { cn } from '@ncthub/utils/format';
import { useState } from 'react';
import { ActionForm } from '@/shared/ui';
import { saveScoreAction } from '../application/actions';
import { type Criterion, scoreProblem, scoreTotal } from '../domain';

/**
 * R5.judge.score: one row of big buttons per sub-criterion (0 to max), made
 * for one hand on a 360 px phone; the total updates as the judge taps.
 */
export function ScoreForm({
  submissionId,
  criteria,
  initial,
  initialFlag,
  initialNote,
  maxScore,
  closed,
}: {
  submissionId: string;
  criteria: Criterion[];
  initial: Record<string, number> | null;
  initialFlag: boolean;
  initialNote: string;
  maxScore: number;
  closed: boolean;
}) {
  const [points, setPoints] = useState<Record<string, number | undefined>>(
    initial ?? {}
  );
  const [flag, setFlag] = useState(initialFlag);
  const problem = scoreProblem(criteria, points);
  const total = scoreTotal(criteria, points);
  return (
    <ActionForm
      action={saveScoreAction}
      submitLabel={initial ? 'Save changes' : 'Save score'}
      disabled={closed || problem !== null}
      className="flex flex-col gap-5"
    >
      <input type="hidden" name="submissionId" value={submissionId} />
      {criteria.map((c) => (
        <fieldset key={c.id} className="flex flex-col gap-2" disabled={closed}>
          <legend className="flex w-full items-baseline justify-between font-medium text-sm">
            <span>{c.label}</span>
            <span className="text-muted-foreground tabular-nums">
              {points[c.id] ?? '–'} / {c.max_points}
            </span>
          </legend>
          <input type="hidden" name={`pt:${c.id}`} value={points[c.id] ?? ''} />
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8">
            {Array.from({ length: c.max_points + 1 }, (_, v) => (
              <button
                key={v}
                type="button"
                aria-pressed={points[c.id] === v}
                aria-label={`${c.label}: ${v}`}
                onClick={() => setPoints((p) => ({ ...p, [c.id]: v }))}
                className={cn(
                  'h-11 rounded-lg border font-semibold text-base tabular-nums transition-colors',
                  points[c.id] === v
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'bg-background hover:bg-secondary'
                )}
              >
                {v}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <div className="flex items-baseline justify-between rounded-lg border bg-secondary/50 px-4 py-3">
        <span className="font-medium">Total</span>
        <span
          data-testid="score-total"
          className="font-bold text-2xl tabular-nums"
        >
          {total}{' '}
          <span className="font-normal text-base text-muted-foreground">
            / {maxScore}
          </span>
        </span>
      </div>
      <div className="flex flex-col gap-2 rounded-lg border px-4 py-3">
        <div className="flex items-center gap-2">
          <Checkbox
            id="not-genuine"
            name="notGenuine"
            checked={flag}
            disabled={closed}
            onCheckedChange={(v) => setFlag(v === true)}
          />
          <Label htmlFor="not-genuine">Not a genuine attempt</Label>
        </div>
        {flag ? (
          <Textarea
            name="note"
            rows={2}
            required
            defaultValue={initialNote}
            placeholder="Why? Admins see this note."
            disabled={closed}
          />
        ) : null}
      </div>
      {problem && !closed ? (
        <p role="status" className="text-muted-foreground text-sm">
          {problem}
        </p>
      ) : null}
    </ActionForm>
  );
}
