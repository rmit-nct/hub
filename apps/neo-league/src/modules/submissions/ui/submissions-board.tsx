import { formatEventClock, nowMs, toMs } from '@/shared/clock';
import { Notice } from '@/shared/ui';
import type { SubmissionVersion } from '../application/queries';
import { type CheckpointKey, checkpointView, MAX_SUBMISSIONS } from '../domain';
import { DemoSubmitForm, PdfSubmitForm } from './submit-forms';

interface CheckpointRow {
  key: CheckpointKey;
  title: string;
  opens_at: string;
  closes_at: string;
  max_score: number;
  versions: SubmissionVersion[];
  currentId: string | null;
}

const HINTS: Record<CheckpointKey, string> = {
  cp1: 'Your problem statement as one PDF, at most 20 MB.',
  cp2: 'Your solution and pitch deck as one PDF of at least 5 pages, at most 20 MB.',
  cp3: '',
};

const BADGE = {
  upcoming: ['Not open yet', 'bg-secondary text-secondary-foreground'],
  open: ['Open', 'bg-[var(--nl-success-bg)] text-[var(--nl-success)]'],
  submitted: [
    'Submitted',
    'bg-[var(--nl-success-bg)] text-[var(--nl-success)]',
  ],
  missed: ['Missed', 'bg-destructive/10 text-destructive'],
} as const;

/**
 * R4.submit.status and R4.submit.gate: every checkpoint at a glance, the
 * team's submissions with time and submitter, and the form when it may submit.
 */
export function SubmissionsBoard({
  checkpoints,
  checkedIn,
  names,
}: {
  checkpoints: CheckpointRow[];
  checkedIn: boolean;
  names: Record<string, string>;
}) {
  const at = nowMs();
  return (
    <ol className="flex flex-col gap-4">
      {checkpoints.map((cp) => {
        const view = checkpointView(
          toMs(cp.opens_at),
          toMs(cp.closes_at),
          at,
          cp.versions.length
        );
        const open =
          view.state === 'open' || (view.state === 'submitted' && view.open);
        const [label, style] = BADGE[view.state];
        const left = MAX_SUBMISSIONS - cp.versions.length;
        const blocked = !open
          ? null
          : !checkedIn
            ? 'Your team has not checked in yet. One member checking in at the desk is enough.'
            : left <= 0
              ? 'Your team has used all 3 submissions for this checkpoint.'
              : null;
        return (
          <li
            key={cp.key}
            data-testid={`submission-${cp.key}`}
            className="flex flex-col gap-4 rounded-xl border bg-card p-5 shadow-sm sm:p-6"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-semibold text-lg">
                {cp.key.toUpperCase()} · {cp.title}
              </h2>
              <span className={`rounded-full px-2 py-0.5 text-xs ${style}`}>
                {label}
              </span>
            </div>
            <p className="text-muted-foreground text-sm tabular-nums">
              {formatEventClock(cp.opens_at)} – {formatEventClock(cp.closes_at)}{' '}
              (Vietnam time). A submission counts only if the server receives it
              before {formatEventClock(cp.closes_at)}.
            </p>
            {view.state === 'missed' ? (
              <Notice tone="danger">
                Your team did not submit this checkpoint, so it scores 0.
              </Notice>
            ) : null}
            {cp.versions.length > 0 ? (
              <div className="flex flex-col gap-2">
                <p className="text-sm">
                  Submitted {cp.versions.length} of {MAX_SUBMISSIONS} times.
                  Only the latest is judged.
                </p>
                <ul className="flex flex-col divide-y rounded-lg border text-sm">
                  {[...cp.versions].reverse().map((v) => (
                    <li key={v.id} className="flex flex-col gap-1 px-3 py-2">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-medium tabular-nums">
                          {formatEventClock(v.submitted_at)}
                        </span>
                        <span className="text-muted-foreground">
                          by {names[v.submitted_by] ?? 'a teammate'}
                        </span>
                        {v.id === cp.currentId ? (
                          <span className="rounded-full bg-primary px-2 py-0.5 text-primary-foreground text-xs">
                            Judged
                          </span>
                        ) : null}
                        {cp.key === 'cp3' ? (
                          <span
                            className={
                              v.speed_eligible
                                ? 'rounded-full bg-[var(--nl-success-bg)] px-2 py-0.5 text-[var(--nl-success)] text-xs'
                                : 'rounded-full bg-[var(--nl-warn-bg)] px-2 py-0.5 text-[var(--nl-warn)] text-xs'
                            }
                          >
                            {v.speed_eligible
                              ? 'Demo reachable'
                              : 'Demo not reachable: no Speed Points'}
                          </span>
                        ) : null}
                      </span>
                      <span className="flex flex-wrap gap-3 text-muted-foreground text-xs">
                        {v.file_path ? (
                          <a
                            className="underline"
                            href={`/files/${v.id}?which=file`}
                            target="_blank"
                            rel="noopener"
                          >
                            PDF, {v.file_pages} pages
                          </a>
                        ) : null}
                        {v.demo_url ? (
                          <a
                            className="break-all underline"
                            href={v.demo_url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {v.demo_url}
                          </a>
                        ) : null}
                        {v.flow_path ? (
                          <a
                            className="underline"
                            href={`/files/${v.id}?which=flow`}
                            target="_blank"
                            rel="noopener"
                          >
                            Flow PDF
                          </a>
                        ) : null}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {open ? (
              blocked ? (
                <Notice tone="warn" role="status">
                  {blocked}
                </Notice>
              ) : cp.key === 'cp3' ? (
                <DemoSubmitForm submitted={cp.versions.length} />
              ) : (
                <PdfSubmitForm
                  checkpointKey={cp.key}
                  submitted={cp.versions.length}
                  hint={HINTS[cp.key]}
                />
              )
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
