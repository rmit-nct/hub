import { Input } from '@ncthub/ui/input';
import { Label } from '@ncthub/ui/label';
import {
  formatEventClock,
  formatEventTime,
  nowMs,
  toEventLocalInput,
  toMs,
} from '@/shared/clock';
import { ActionForm } from '@/shared/ui';
import {
  adjustCheckpoint,
  judgingAction,
  updateDaySettings,
  updateRubric,
} from '../application/actions';
import type { Checkpoint, RubricCriterion } from '../application/queries';
import {
  CHECKPOINT_LABELS,
  type CheckpointState,
  checkpointState,
} from '../domain';

const STATE_STYLE: Record<CheckpointState, string> = {
  upcoming: 'bg-secondary text-secondary-foreground',
  open: 'bg-[var(--nl-success-bg)] text-[var(--nl-success)]',
  closed: 'bg-[var(--nl-warn-bg)] text-[var(--nl-warn)]',
};

const STATE_LABEL: Record<CheckpointState, string> = {
  upcoming: 'Not open yet',
  open: 'Open',
  closed: 'Closed',
};

/** R8.control.adjust-window, R8.control.close-judging, R5.control.rubric-config */
export function AdminDayPlan({
  plan,
}: {
  plan: (Checkpoint & { rubric: RubricCriterion[] })[];
}) {
  const at = nowMs();
  return (
    <ol className="flex flex-col gap-4">
      {plan.map((cp) => {
        const state = checkpointState(
          toMs(cp.opens_at),
          toMs(cp.closes_at),
          at
        );
        return (
          <li
            key={cp.key}
            data-testid={`checkpoint-${cp.key}`}
            className="flex flex-col gap-4 rounded-xl border bg-card p-5 shadow-sm"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-semibold text-lg">
                {CHECKPOINT_LABELS[cp.key]} · {cp.title}
                <span className="ml-2 font-normal text-muted-foreground text-sm">
                  max {cp.max_score} points
                </span>
              </h3>
              <span className="flex gap-2 text-xs">
                <span
                  className={`rounded-full px-2 py-0.5 ${STATE_STYLE[state]}`}
                >
                  {STATE_LABEL[state]}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 ${cp.judging_closed_at ? 'bg-secondary' : 'bg-[var(--nl-success-bg)] text-[var(--nl-success)]'}`}
                >
                  {cp.judging_closed_at ? 'Judging closed' : 'Judging open'}
                </span>
              </span>
            </div>
            <p className="text-sm tabular-nums">
              {formatEventClock(cp.opens_at)} – {formatEventClock(cp.closes_at)}{' '}
              <span className="text-muted-foreground">
                ({formatEventTime(cp.opens_at)})
              </span>
            </p>

            <div className="flex flex-wrap gap-2">
              {state === 'upcoming' ? (
                <ActionForm
                  action={adjustCheckpoint}
                  submitLabel="Open now"
                  variant="outline"
                  size="sm"
                  reason={{
                    title: `Open ${CHECKPOINT_LABELS[cp.key]} now?`,
                    body: `It accepts submissions from now until ${formatEventClock(cp.closes_at)}. Two checkpoints cannot be open at once.`,
                    confirmLabel: 'Open now',
                  }}
                >
                  <input type="hidden" name="key" value={cp.key} />
                  <input type="hidden" name="op" value="open_now" />
                </ActionForm>
              ) : state === 'open' ? (
                <ActionForm
                  action={adjustCheckpoint}
                  submitLabel="Close now"
                  variant="destructive"
                  size="sm"
                  reason={{
                    title: `Close ${CHECKPOINT_LABELS[cp.key]} now?`,
                    body: 'Submissions that reach the server from now on are refused.',
                    confirmLabel: 'Close now',
                  }}
                >
                  <input type="hidden" name="key" value={cp.key} />
                  <input type="hidden" name="op" value="close_now" />
                </ActionForm>
              ) : (
                <span className="self-center text-muted-foreground text-xs">
                  To reopen it, give it a new closing time under Change times.
                </span>
              )}
              {state === 'closed' ? (
                cp.judging_closed_at ? (
                  <ActionForm
                    action={judgingAction}
                    submitLabel="Reopen judging"
                    variant="outline"
                    size="sm"
                    reason={{
                      title: `Reopen judging for ${CHECKPOINT_LABELS[cp.key]}?`,
                      body: 'Judges can score and edit scores again.',
                      confirmLabel: 'Reopen judging',
                    }}
                  >
                    <input type="hidden" name="key" value={cp.key} />
                    <input type="hidden" name="op" value="reopen" />
                  </ActionForm>
                ) : (
                  <ActionForm
                    action={judgingAction}
                    submitLabel="Close judging"
                    variant="outline"
                    size="sm"
                    confirm={{
                      title: `Close judging for ${CHECKPOINT_LABELS[cp.key]}?`,
                      body: 'Judges can no longer score or change scores for this checkpoint. You can reopen it with a reason.',
                      confirmLabel: 'Close judging',
                    }}
                  >
                    <input type="hidden" name="key" value={cp.key} />
                    <input type="hidden" name="op" value="close" />
                  </ActionForm>
                )
              ) : null}
            </div>

            <details className="rounded-lg border px-4 py-3 text-sm">
              <summary className="cursor-pointer font-medium">
                Change times
              </summary>
              <ActionForm
                action={adjustCheckpoint}
                submitLabel="Save times"
                size="sm"
                className="mt-3 flex flex-col gap-3"
              >
                <input type="hidden" name="key" value={cp.key} />
                <input type="hidden" name="op" value="set_times" />
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`${cp.key}-opens`}>
                      Opens (Vietnam time)
                    </Label>
                    <Input
                      id={`${cp.key}-opens`}
                      name="opensAt"
                      type="datetime-local"
                      step={1}
                      defaultValue={toEventLocalInput(cp.opens_at)}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`${cp.key}-closes`}>
                      Closes (Vietnam time)
                    </Label>
                    <Input
                      id={`${cp.key}-closes`}
                      name="closesAt"
                      type="datetime-local"
                      step={1}
                      defaultValue={toEventLocalInput(cp.closes_at)}
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`${cp.key}-times-reason`}>
                    Reason (audit log)
                  </Label>
                  <Input id={`${cp.key}-times-reason`} name="reason" required />
                </div>
              </ActionForm>
            </details>

            <details className="rounded-lg border px-4 py-3 text-sm">
              <summary className="cursor-pointer font-medium">
                Rubric:{' '}
                {cp.rubric.map((r) => `${r.label} ${r.max_points}`).join(', ')}
              </summary>
              <ActionForm
                action={updateRubric}
                submitLabel="Save rubric"
                size="sm"
                className="mt-3 flex flex-col gap-3"
              >
                <input type="hidden" name="key" value={cp.key} />
                <input type="hidden" name="maxScore" value={cp.max_score} />
                <p className="text-muted-foreground text-xs">
                  Sub-criteria must add up to {cp.max_score}. Leave a row empty
                  to remove it. The rubric is locked once a judge has scored
                  this checkpoint.
                </p>
                {[0, 1, 2, 3, 4, 5].map((i) => {
                  const row = cp.rubric[i];
                  return (
                    <div key={i} className="grid grid-cols-[1fr_6rem] gap-2">
                      <Input
                        name="label"
                        aria-label={`Sub-criterion ${i + 1}`}
                        defaultValue={row?.label ?? ''}
                      />
                      <Input
                        name="points"
                        aria-label={`Maximum points ${i + 1}`}
                        inputMode="numeric"
                        defaultValue={row ? String(row.max_points) : ''}
                      />
                    </div>
                  );
                })}
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`${cp.key}-rubric-reason`}>
                    Reason (audit log)
                  </Label>
                  <Input
                    id={`${cp.key}-rubric-reason`}
                    name="reason"
                    required
                  />
                </div>
              </ActionForm>
            </details>
          </li>
        );
      })}
    </ol>
  );
}

/** Check-in window and the day personal codes appear (R3.checkin.qr, R3.checkin.window). */
export function DaySettingsForm({
  qrVisibleFrom,
  checkinOpensAt,
  checkinClosesAt,
}: {
  qrVisibleFrom: string;
  checkinOpensAt: string;
  checkinClosesAt: string;
}) {
  const fields = [
    {
      name: 'qr_visible_from',
      label: 'Personal QR codes shown from',
      value: qrVisibleFrom,
    },
    {
      name: 'checkin_opens_at',
      label: 'Check-in opens',
      value: checkinOpensAt,
    },
    {
      name: 'checkin_closes_at',
      label: 'Check-in closes',
      value: checkinClosesAt,
    },
  ];
  return (
    <ActionForm action={updateDaySettings} submitLabel="Save" size="sm">
      <div className="grid gap-3 sm:grid-cols-3">
        {fields.map((f) => (
          <div key={f.name} className="flex flex-col gap-1.5">
            <Label htmlFor={f.name}>{f.label}</Label>
            <Input
              id={f.name}
              name={f.name}
              type="datetime-local"
              step={1}
              defaultValue={toEventLocalInput(f.value)}
            />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="day-settings-reason">Reason (audit log)</Label>
        <Input id="day-settings-reason" name="reason" required />
      </div>
    </ActionForm>
  );
}
